// Prawdopodobieństwa ruchów człowieka o danym Elo (skala Lichess rapid/blitz) z modelu Maia-3.
// Działa z onnxruntime-web i chess.js. Model przyjmuje samą pozycję, bez historii partii.
import { Chess } from 'chess.js'
import type * as Ort from 'onnxruntime-web'

export interface RuchMaia { uci: string; san: string; p: number }

const FIGURY = 'PNBRQKpnbrqk'
const odbijPole = (p: string) => p[0] + (9 - Number(p[1]))
export const odbijRuch = (u: string): string => odbijPole(u.slice(0, 2)) + odbijPole(u.slice(2, 4)) + u.slice(4)

// Sieć zawsze widzi planszę od strony gracza na ruchu, zapisaną jako białe.
export function tokeny(fen: string): Float32Array {
  const [plansza, strona] = fen.split(' ')
  const t = new Float32Array(64 * 12)
  plansza.split('/').forEach((wiersz, i) => {
    let kol = 0
    for (const z of wiersz) {
      if (/\d/.test(z)) { kol += Number(z); continue }
      const czarne = strona === 'b'
      const figura = czarne ? (z === z.toUpperCase() ? z.toLowerCase() : z.toUpperCase()) : z
      const rzad = czarne ? i : 7 - i
      t[(rzad * 8 + kol) * 12 + FIGURY.indexOf(figura)] = 1
      kol++
    }
  })
  return t
}

export async function rozkladRuchow(
  ort: Pick<typeof Ort, 'Tensor'>, sesja: Ort.InferenceSession, indeksy: Record<string, number>,
  fen: string, eloBota: number, eloGracza: number,
): Promise<RuchMaia[]> {
  const wynik = await sesja.run({
    tokens: new ort.Tensor('float32', tokeny(fen), [1, 64, 12]),
    elo_self: new ort.Tensor('float32', Float32Array.of(eloBota), [1]),
    elo_oppo: new ort.Tensor('float32', Float32Array.of(eloGracza), [1]),
  })
  const logity = wynik.logits_move.data as Float32Array
  const czarne = fen.split(' ')[1] === 'b'
  const ruchy = new Chess(fen).moves({ verbose: true }).map((m) => {
    const uci = m.from + m.to + (m.promotion ?? '')
    return { uci, san: m.san, l: logity[indeksy[czarne ? odbijRuch(uci) : uci]] }
  })
  const max = Math.max(...ruchy.map((r) => r.l))
  const suma = ruchy.reduce((s, r) => s + Math.exp(r.l - max), 0)
  return ruchy
    .map(({ uci, san, l }) => ({ uci, san, p: Math.exp(l - max) / suma }))
    .sort((a, b) => b.p - a.p)
}

/** Logarytm szansy, że człowiek o każdym z podanych Elo zagrałby ten ruch. Liczone jednym przebiegiem sieci. */
export async function logSzanse(
  ort: Pick<typeof Ort, 'Tensor'>, sesja: Ort.InferenceSession, indeksy: Record<string, number>,
  fen: string, uci: string, elo: readonly number[],
): Promise<number[]> {
  const n = elo.length
  const jedna = tokeny(fen)
  const t = new Float32Array(n * jedna.length)
  for (let i = 0; i < n; i++) t.set(jedna, i * jedna.length)
  const e = Float32Array.from(elo)
  const wynik = await sesja.run({
    tokens: new ort.Tensor('float32', t, [n, 64, 12]),
    elo_self: new ort.Tensor('float32', e, [n]),
    elo_oppo: new ort.Tensor('float32', e, [n]),
  })
  const logity = wynik.logits_move.data as Float32Array
  const szer = logity.length / n
  const czarne = fen.split(' ')[1] === 'b'
  const nr = (u: string) => indeksy[czarne ? odbijRuch(u) : u]
  const legalne = new Chess(fen).moves({ verbose: true }).map((m) => nr(m.from + m.to + (m.promotion ?? '')))
  return elo.map((_, i) => {
    const l = legalne.map((k) => logity[i * szer + k])
    const max = Math.max(...l)
    return logity[i * szer + nr(uci)] - max - Math.log(l.reduce((s, x) => s + Math.exp(x - max), 0))
  })
}

/**
 * Jaką część rozkładu bot bierze pod uwagę. Z pomiaru na partiach ludzi (README): od 1450 odcinanie rzadkich
 * ruchów dawało za mało błędów, a na 1100 jego brak dawał ich za dużo. Pomiędzy przejście liniowe.
 */
export const odciecie = (elo: number) => Math.min(1, Math.max(0.95, 0.95 + (0.05 * (elo - 1100)) / 350))

/** Losowanie zgodne z częstością. topP < 1 pomija najrzadsze ruchy. */
export function wylosuj(rozklad: RuchMaia[], topP = 1, los: () => number = Math.random): RuchMaia {
  const pula: RuchMaia[] = []
  let suma = 0
  for (const r of rozklad) { pula.push(r); suma += r.p; if (suma >= topP) break }
  let x = los() * suma
  return pula.find((r) => (x -= r.p) <= 0) ?? pula.at(-1)!
}
