// Partia ze znajomym. Każda strona publikuje cały swój stan, druga go scala.
// Dzięki temu zgubiona albo powtórzona wiadomość niczego nie psuje. Czyste funkcje, bez sieci.
import { dodajRuch, pozycja, przebieg, wynikPartii, type Partia, type Wiadomosc, type Znajomy } from './partia'
import { legalny } from './premove'
import { odtworz } from './szachy'
import { nowyZegar, type Zegar } from './zegar'
import { wykonajRuch } from './chess2'

/** bez 0/O i 1/I/L, żeby kod dało się przedyktować */
const ZNAKI = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const DLUGOSC_KODU = 6
export const BONUS_MS = 15_000

export const nowyKod = () => [...crypto.getRandomValues(new Uint8Array(DLUGOSC_KODU))].map((x) => ZNAKI[x % ZNAKI.length]).join('')

/** Kod wpisany przez człowieka: małe litery i spacje nie przeszkadzają. null = to nie jest kod. */
export function czytajKod(tekst: string): string | null {
  const k = tekst.toUpperCase().replace(/[\s-]/g, '')
  return k.length === DLUGOSC_KODU && [...k].every((c) => ZNAKI.includes(c)) ? k : null
}

export interface Stan {
  gracz: string
  nr: number
  kolorA: 'w' | 'b'
  wariant?: 'chess_v2'
  tempo: [number, number] | null
  ruchy: string[]
  zegar: { w: number; b: number } | null
  poddaje?: boolean
  naCzas?: boolean
  /** ogłosiłem wygraną, bo rywal zniknął */
  walkower?: boolean
  proponuje?: number
  przyjalem?: number
  odrzucilem?: number
  rewanz?: boolean
  /** partia przerwana przed pierwszym ruchem obu stron */
  przerywam?: boolean
  dalem: number
  czat: Omit<Wiadomosc, 'moja'>[]
}

export const kolorRywala = (k: 'w' | 'b') => (k === 'w' ? 'b' : 'w')
export const kolorW = (z: Pick<Znajomy, 'rola' | 'kolorA' | 'nr'>): 'w' | 'b' => {
  const a = z.nr % 2 ? kolorRywala(z.kolorA) : z.kolorA
  return z.rola === 'a' ? a : kolorRywala(a)
}

export const idPartii = (kod: string, nr: number) => `znajomy-${kod}-${nr}`

export function nowaPartiaZnajomych(
  z: Pick<Znajomy, 'kod' | 'rola' | 'gracz' | 'nr' | 'kolorA'>, zegar: Zegar | undefined, eloBota: number, wariant?: Partia['wariant'],
): Partia {
  // tylko te pola: propozycje remisu i rewanżu z poprzedniej partii nie mogą przejść dalej
  const { kod, rola, gracz, nr, kolorA } = z
  return {
    id: idPartii(z.kod, z.nr), data: new Date().toISOString(), kolorGracza: kolorW(z), eloBota, ruchy: [], zegar, ...(wariant && { wariant }),
    znajomy: { kod, rola, gracz, nr, kolorA, czat: [], dalem: 0, dostalem: 0 },
  }
}

/** Partia dla dołączającego, ze stanu zakładającego. */
export const zeStanu = (kod: string, gracz: string, s: Stan, eloBota: number): Partia =>
  nowaPartiaZnajomych({ kod, rola: 'b', gracz, nr: s.nr, kolorA: s.kolorA }, s.tempo ? nowyZegar(...s.tempo) : undefined, eloBota, s.wariant)

export function stanZ(p: Partia, przerywam = false): Stan {
  const z = p.znajomy!
  return {
    gracz: z.gracz, nr: z.nr, kolorA: z.kolorA, wariant: p.wariant,
    tempo: p.zegar ? [p.zegar.minuty, p.zegar.dodatek] : null,
    ruchy: p.ruchy.map((r) => r.uci),
    zegar: p.zegar ? { w: p.zegar.w, b: p.zegar.b } : null,
    poddaje: p.poddana, naCzas: p.naCzas === p.kolorGracza, walkower: p.porzucil === kolorRywala(p.kolorGracza),
    proponuje: z.proponuje, przyjalem: z.przyjalem, odrzucilem: z.odrzucilem, rewanz: z.rewanz, przerywam: przerywam || undefined,
    dalem: z.dalem,
    czat: z.czat.filter((w) => w.moja).slice(-30).map(({ n, t, tekst }) => ({ n, t, tekst })),
  }
}

/** Czy propozycja remisu rywala jest jeszcze aktualna: mój następny ruch ją odrzuca. */
export function propozycjaRywala(p: Partia): number | null {
  const z = p.znajomy
  const n = z?.rywalProponuje
  if (n === undefined || z!.odrzucilem === n || wynikPartii(p)) return null
  const ja = p.kolorGracza === 'w' ? 0 : 1
  return p.ruchy.some((_, i) => i >= n && i % 2 === ja) ? null : n
}

export function rewanz(p: Partia): Partia {
  const z = p.znajomy!
  const nowa = nowaPartiaZnajomych({ ...z, nr: z.nr + 1 }, p.zegar && nowyZegar(p.zegar.minuty, p.zegar.dodatek), p.eloBota, p.wariant)
  return { ...nowa, znajomy: { ...nowa.znajomy!, czat: z.czat, jest: true } }
}

/** Ruchy rywala dopisane do mojej listy; null, gdy listy się nie zgadzają albo ruch jest nielegalny. */
function dopisz(p: Partia, ruchy: string[]): Partia | null {
  if (ruchy.length <= p.ruchy.length || p.ruchy.some((r, i) => r.uci !== ruchy[i])) return null
  let x = p
  for (const uci of ruchy.slice(p.ruchy.length)) {
    if (wynikPartii(x) || !(x.wariant ? wykonajRuch(przebieg(x).stan, uci) : legalny(odtworz(pozycja(x)).fen(), uci))) return null
    x = dodajRuch(x, uci)
  }
  return x
}

export type Wynik = { partia: Partia; nowa?: undefined; przerwana?: undefined } | { nowa: Partia; partia?: undefined; przerwana?: undefined } | { przerwana: true; partia?: undefined; nowa?: undefined }

/** Scala stan rywala z moją partią. Ta sama partia wraca, gdy nic się nie zmieniło. */
export function scal(p: Partia, s: Stan): Wynik {
  const z = p.znajomy!
  if (s.gracz === z.gracz) return { partia: p }
  if (s.nr !== z.nr) return s.nr === z.nr + 1 && z.rewanz ? { nowa: rewanz(p) } : { partia: p }
  if (s.przerywam && p.ruchy.length < 2) return { przerwana: true }

  const ja = p.kolorGracza
  const on = kolorRywala(ja)
  const nowe = s.czat.filter((w) => !z.czat.some((x) => !x.moja && x.n === w.n)).map((w) => ({ n: w.n, t: w.t, tekst: String(w.tekst).slice(0, 200), moja: false }))
  let x: Partia = p
  const zmienZ = (co: Partial<Znajomy>) => {
    const obecne = x.znajomy!
    if (Object.entries(co).some(([k, w]) => obecne[k as keyof Znajomy] !== w)) x = { ...x, znajomy: { ...obecne, ...co } }
  }
  zmienZ({ jest: true, rywalRewanz: s.rewanz, rywalProponuje: s.proponuje, rywalOdrzucil: s.odrzucilem })
  if (nowe.length) zmienZ({ czat: [...z.czat, ...nowe].sort((a, b) => a.t - b.t) })

  if (!wynikPartii(x)) {
    const dalej = dopisz(x, s.ruchy)
    if (dalej) {
      x = dalej
      if (x.zegar && s.zegar) {
        // czas po swoich ruchach zna najlepiej ten, kto je robił; swój bierzemy od rywala tylko po utracie zapisu
        const mojeZDrugiej = s.ruchy.slice(p.ruchy.length).some((_, i) => (p.ruchy.length + i) % 2 === (ja === 'w' ? 0 : 1))
        x = { ...x, zegar: { ...x.zegar, [on]: s.zegar[on], ...(mojeZDrugiej && { [ja]: s.zegar[ja] }) } }
      }
    }
    const bonus = s.dalem - x.znajomy!.dostalem
    if (bonus > 0) {
      zmienZ({ dostalem: s.dalem })
      if (x.zegar) x = { ...x, zegar: { ...x.zegar, [ja]: x.zegar[ja] + bonus * BONUS_MS } }
    }
    if (s.poddaje) x = { ...x, poddalRywal: true }
    else if (s.naCzas && x.zegar) x = { ...x, naCzas: on, zegar: { ...x.zegar, [on]: 0 } }
    else if (s.walkower) x = { ...x, porzucil: ja }
    else if (z.proponuje !== undefined && s.przyjalem === z.proponuje) x = { ...x, remis: true }
  }
  if (z.rewanz && s.rewanz && wynikPartii(x)) return { nowa: rewanz(x) }
  return { partia: x }
}
