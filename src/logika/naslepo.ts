// Szachy na ślepo: pytania do ćwiczeń i polski zapis ruchów. Same zasady gry, bez interfejsu.
import { Chess, type Move, type PieceSymbol, type Square } from 'chess.js'

/** losowa liczba z [0, 1) */
export type Los = () => number
const wybierz = <T,>(lista: T[], los: Los) => lista[Math.floor(los() * lista.length)]

export const POLA: Square[] = [...'abcdefgh'].flatMap((l) => [...'12345678'].map((c) => (l + c) as Square))
export const jasne = (pole: string) => (pole.charCodeAt(0) + Number(pole[1])) % 2 === 1

export const skokSkoczka = (z: string, na: string) => {
  const x = Math.abs(z.charCodeAt(0) - na.charCodeAt(0))
  const y = Math.abs(Number(z[1]) - Number(na[1]))
  return x * y === 2
}

export interface PytaniePola { tresc: string; odpowiedzi: [string, string]; dobra: 0 | 1 }

/** Na przemian: kolor pola i to, czy skoczek może na nie skoczyć. W połowie pytań o skoczka może. */
export function pytaniePola(nr: number, los: Los = Math.random): PytaniePola {
  const pole = wybierz(POLA, los)
  if (nr % 2 === 0) return { tresc: `Jaki kolor ma pole ${pole}?`, odpowiedzi: ['Jasne', 'Ciemne'], dobra: jasne(pole) ? 0 : 1 }
  const tak = los() < 0.5
  const cel = wybierz(POLA.filter((p) => p !== pole && skokSkoczka(pole, p) === tak), los)
  return { tresc: `Skoczek stoi na ${pole}. Czy może skoczyć na ${cel}?`, odpowiedzi: ['Tak', 'Nie'], dobra: tak ? 0 : 1 }
}

const LITERY: Record<string, string> = { K: 'K', Q: 'H', R: 'W', B: 'G', N: 'S' }
/** Angielski SAN na polski: Nf3 → Sf3, e8=Q → e8=H. */
export const poPolsku = (san: string) => san.replace(/[KQRBN]/g, (f) => LITERY[f])

const NAZWY_FIGUR: Record<PieceSymbol, string> = { p: 'pionek', n: 'skoczek', b: 'goniec', r: 'wieża', q: 'hetman', k: 'król' }

/** Ruch słowami, do przeczytania na głos: „skoczek z g1 na f3”. */
export function slownie(m: Move): string {
  const szach = m.san.endsWith('#') ? ', mat' : m.san.endsWith('+') ? ', szach' : ''
  if (m.isKingsideCastle()) return 'krótka roszada' + szach
  if (m.isQueensideCastle()) return 'długa roszada' + szach
  const promocja = m.promotion ? `, promocja: ${NAZWY_FIGUR[m.promotion]}` : ''
  return `${NAZWY_FIGUR[m.piece]} z ${m.from} ${m.captured ? 'bije na' : 'na'} ${m.to}${promocja}${szach}`
}

const goly = (zapis: string) => zapis.replace(/[\s+#x=:!?-]/g, '').replace(/0/g, 'O')

/** Wpisany ruch (Sf3, e4, Gxc4, O-O, g1f3) na UCI; null, gdy nielegalny albo niejednoznaczny. */
export function zWpisu(fen: string, tekst: string): string | null {
  const wpis = goly(tekst)
  if (!wpis) return null
  const ruchy = new Chess(fen).moves({ verbose: true })
  // hetman sam z siebie, żeby „e8” wystarczyło
  const zapisy = (m: Move) => {
    const uci = m.from + m.to + (m.promotion ?? '')
    const san = goly(poPolsku(m.san))
    return m.promotion === 'q' ? [san, uci, san.slice(0, -1), m.from + m.to] : [san, uci]
  }
  // najpierw z wielkością liter: „Gc4” to goniec, „gxf4” pionek
  for (const f of [(z: string) => z, (z: string) => z.toLowerCase()]) {
    const trafione = ruchy.filter((m) => zapisy(m).some((z) => f(z) === f(wpis)))
    if (trafione.length === 1) return trafione[0].from + trafione[0].to + (trafione[0].promotion ?? '')
  }
  return null
}

export interface PytaniePamieci {
  /** ruchy do wysłuchania, po angielsku (SAN) od pozycji startowej */
  ruchy: string[]
  /** np. „biały skoczek z g1” */
  figura: string
  pole: Square
}

const DOPELNIACZ: Record<PieceSymbol, [string, string]> = {
  p: ['biały pionek', 'czarny pionek'], n: ['biały skoczek', 'czarny skoczek'], b: ['biały goniec', 'czarny goniec'],
  r: ['biała wieża', 'czarna wieża'], q: ['biały hetman', 'czarny hetman'], k: ['biały król', 'czarny król'],
}

/** Gdzie po tych ruchach stoi jedna z figur, która się ruszyła i nie została zbita. */
export function pytaniePamieci(linia: string[], ile: number, los: Los = Math.random): PytaniePamieci {
  const gra = new Chess()
  const ruchy = linia.slice(0, ile)
  /** obecne pole → skąd figura ruszyła na początku */
  const skad = new Map<Square, Square>()
  for (const san of ruchy) {
    const m = gra.move(san)
    const start = skad.get(m.from) ?? m.from
    skad.delete(m.from)
    skad.delete(m.to)
    skad.set(m.to, start)
  }
  const [pole, start] = wybierz([...skad], los)
  const f = gra.get(pole)!
  return { ruchy, figura: `${DOPELNIACZ[f.type][f.color === 'w' ? 0 : 1]} z ${start}`, pole }
}
