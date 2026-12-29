// Tryb „Nauka”: plan dnia (A: trening, B: gra), pozycje do ćwiczeń i pomiar postępu. Czyste funkcje, bez interfejsu.
import type { Chess, Square } from 'chess.js'
import { dzien, czytajJson } from './postep'
import { doPowtorki, type Karty } from './powtorki'
import { odtworz, zDrugaStrona, zyskNaPolu } from './szachy'
import { wynikPartii, type Partia } from './partia'
import type { WynikiKoncowek } from './koncowki'
import type { Blad, Magazyn } from './zapis'

export type TypDnia = 'A' | 'B'
export type Krok = 'powtorki' | 'grozby' | 'otwarcia' | 'spokojne' | 'koncowka' | 'partia' | 'analiza'

export const KROKI: Record<TypDnia, { krok: Krok; nazwa: string; ile: number; minuty: number }[]> = {
  A: [
    { krok: 'powtorki', nazwa: 'Powtórki z Twoich błędów', ile: 6, minuty: 6 },
    { krok: 'grozby', nazwa: 'Co mi grozi?', ile: 10, minuty: 5 },
    { krok: 'otwarcia', nazwa: 'Otwarcia z pamięci', ile: 2, minuty: 4 },
    { krok: 'spokojne', nazwa: 'Co tu zagrać?', ile: 5, minuty: 5 },
    { krok: 'koncowka', nazwa: 'Końcówka z botem', ile: 1, minuty: 8 },
  ],
  B: [
    { krok: 'otwarcia', nazwa: 'Otwarcia z pamięci', ile: 1, minuty: 4 },
    { krok: 'partia', nazwa: 'Partia 10 minut z rutyną', ile: 1, minuty: 20 },
    { krok: 'analiza', nazwa: 'Popraw błędy z tej partii', ile: 3, minuty: 6 },
  ],
}

export const RUTYNA = [
  'Co mi grozi po ostatnim ruchu rywala?',
  'Czy mam szacha, bicie albo atak?',
  'Nic nie ma? Poprawiam najgorzej stojącą figurę.',
  'Czy po moim ruchu coś stoi niebronione?',
]

export interface Dzien {
  data: string // RRRR-MM-DD
  typ: TypDnia
  /** numer bieżącego kroku; równy liczbie kroków = plan zrobiony */
  krok: number
  /** ile sztuk zrobione w bieżącym kroku */
  licznik: number
  /** „Co mi grozi?”: trafienia za pierwszym razem */
  grozby?: { ok: number; razem: number }
  /** partia z planu (dzień B) */
  partiaId?: string
}
export interface StanNauki {
  /** pierwszy dzień z planem: od niego liczymy „przed” i „po” */
  od?: string
  dni: Dzien[]
  biale: string
  czarne: string
  koncowki?: WynikiKoncowek
}

const KLUCZ = 'trener.nauka'
export const wczytajNauke = (m: Magazyn): StanNauki => ({ dni: [], biale: 'wloska', czarne: 'caro', ...czytajJson<Partial<StanNauki>>(m, KLUCZ, {}) })
export const zapiszNauke = (m: Magazyn, s: StanNauki) => m.setItem(KLUCZ, JSON.stringify({ ...s, dni: s.dni.slice(-200) }))

export const skonczony = (d: Dzien) => d.krok >= KROKI[d.typ].length

/**
 * Dzisiejszy plan. Dni idą na zmianę: po skończonym A jest B i odwrotnie. Niedokończony typ wraca.
 * Nie zapisuje niczego: dzień trafia do stanu dopiero po pierwszym zrobionym elemencie.
 */
export function dzisiaj(s: StanNauki, teraz = new Date()): Dzien {
  const data = dzien(teraz)
  const ostatni = s.dni.at(-1)
  if (ostatni?.data === data) return ostatni
  // końcówka to dodatek na koniec: do zmiany dnia wystarczą pozostałe kroki
  const zrobiony = [...s.dni].reverse().find((d) => d.krok >= KROKI[d.typ].filter((k) => k.krok !== 'koncowka').length)
  return { data, typ: zrobiony?.typ === 'A' ? 'B' : 'A', krok: 0, licznik: 0 }
}

export function zapiszDzien(s: StanNauki, d: Dzien): StanNauki {
  return { ...s, od: s.od ?? d.data, dni: [...s.dni.filter((x) => x.data !== d.data), d] }
}

/** Zaliczone `o` sztuk w bieżącym kroku; `wymagane` bywa mniejsze niż w planie, gdy brakuje materiału. */
export function dalej(d: Dzien, o = 1, wymagane = KROKI[d.typ][d.krok]?.ile ?? 0): Dzien {
  if (skonczony(d)) return d
  const licznik = d.licznik + o
  return licznik >= wymagane ? { ...d, krok: d.krok + 1, licznik: 0 } : { ...d, licznik }
}

// ---------- „Co mi grozi?” ----------

/**
 * Pola strony na ruchu, które rywal może teraz zbić z zyskiem, a przy groźbie mata w 1 także pole króla.
 * null, gdy jest szach albo koniec partii (wtedy nie ma czego szukać).
 */
export function zagrozenia(fen: string): { pola: Square[]; mat: boolean } | null {
  const gra = odtworz({ start: fen, ruchy: [] })
  if (gra.isCheck() || gra.isGameOver()) return null
  const rywal = zDrugaStrona(fen)
  const moje = gra.board().flat().filter((f) => f && f.color === gra.turn())
  const pola = moje.filter((f) => f!.type !== 'k' && zyskNaPolu(rywal, f!.square) > 0).map((f) => f!.square)
  const mat = rywal.moves().some((r) => r.endsWith('#'))
  if (mat) pola.push(moje.find((f) => f!.type === 'k')!.square)
  return { pola, mat }
}

/** Pozycja do ćwiczenia; `ostatni` to ruch rywala, który do niej doprowadził. */
export interface Kandydat { fen: string; ostatni?: string }

/** Pozycje z Twoich partii, w których rywal właśnie ruszył i teraz Twoja kolej. */
export function pozycjeZPartii(partie: Partia[], odRuchu = 8, doRuchu = 80): Kandydat[] {
  return partie.filter((p) => !p.wariant).flatMap((p) => {
    const gra = odtworz({ ruchy: [] })
    const wynik: Kandydat[] = []
    for (let i = 0; i < Math.min(p.ruchy.length, doRuchu + 1); i++) {
      if (i >= odRuchu && gra.turn() === p.kolorGracza) wynik.push({ fen: gra.fen(), ostatni: p.ruchy[i - 1]?.uci })
      const u = p.ruchy[i].uci
      gra.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] })
    }
    return wynik
  })
}

export function potasuj<T>(lista: T[], los: () => number = Math.random): T[] {
  const x = [...lista]
  for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(los() * (i + 1)); [x[i], x[j]] = [x[j], x[i]] }
  return x
}

export interface PozycjaGrozb extends Kandydat { pola: Square[]; mat: boolean }

/**
 * `ile` pozycji, z czego ok. 3 na 10 bez żadnej groźby, żeby „coś zawsze wisi” nie było odpowiedzią.
 * Gdy jednego rodzaju brakuje, dopełnia drugim.
 */
export function wybierzGrozby(kandydaci: Kandydat[], ile = 10, los: () => number = Math.random): PozycjaGrozb[] {
  const z: PozycjaGrozb[] = [], bez: PozycjaGrozb[] = []
  const celBez = Math.round(ile * 0.3)
  for (const k of potasuj([...new Map(kandydaci.map((x) => [x.fen, x])).values()], los)) {
    if (z.length >= ile - celBez && bez.length >= celBez) break
    const g = zagrozenia(k.fen)
    if (g) (g.pola.length ? z : bez).push({ ...k, ...g })
  }
  const spokojne = bez.slice(0, Math.max(celBez, ile - z.length))
  return potasuj([...z.slice(0, ile - spokojne.length), ...spokojne], los)
}

// ---------- „Co tu zagrać?” ----------

/** Nic nie wisi po żadnej stronie i nie ma szacha: trzeba wymyślić plan, a nie zbić figurę. */
export function jestCicha(fen: string): boolean {
  const g = zagrozenia(fen)
  if (!g || g.pola.length) return false
  const gra = odtworz({ start: fen, ruchy: [] })
  return gra.board().flat().every((f) => !f || f.color === gra.turn() || f.type === 'k' || zyskNaPolu(gra, f.square) === 0)
}

const FIGURY: Record<string, string> = { n: 'skoczek', b: 'goniec', r: 'wieża', q: 'hetman' }
const DOM: Record<'w' | 'b', Record<string, string>> = {
  w: { b1: 'n', g1: 'n', c1: 'b', f1: 'b' },
  b: { b8: 'n', g8: 'n', c8: 'b', f8: 'b' },
}

/** Fakty z planszy, które podpowiadają, czego szukać. Nie oceniają ruchów. */
export function tropy(fen: string): string[] {
  const gra: Chess = odtworz({ start: fen, ruchy: [] })
  const ja = gra.turn()
  const figury = gra.board().flat().filter((f) => f && f.color === ja).map((f) => f!)
  const wynik: string[] = []
  const wDomu = figury.filter((f) => DOM[ja][f.square] === f.type)
  if (wDomu.length) wynik.push(`Jeszcze nie wyszły: ${wDomu.map((f) => `${FIGURY[f.type]} ${f.square}`).join(', ')}.`)
  const prawa = gra.getCastlingRights(ja)
  if (prawa.k || prawa.q) wynik.push('Król może jeszcze zrobić roszadę.')
  const linie = 'abcdefgh'.split('').filter((l) => !gra.board().flat().some((f) => f && f.type === 'p' && f.square[0] === l))
  const bezWiezy = linie.filter((l) => !figury.some((f) => f.type === 'r' && f.square[0] === l))
  if (bezWiezy.length && figury.some((f) => f.type === 'r')) wynik.push(`Linia ${bezWiezy[0]} jest bez pionków i nie ma na niej Twojej wieży.`)
  const ruchliwe = figury.filter((f) => (f.type === 'n' || f.type === 'b') && DOM[ja][f.square] !== f.type)
    .map((f) => ({ f, n: gra.moves({ square: f.square }).length })).sort((a, b) => a.n - b.n)
  if (ruchliwe[0] && ruchliwe[0].n <= 2) wynik.push(`Mało pól ma ${FIGURY[ruchliwe[0].f.type]} na ${ruchliwe[0].f.square} (${ruchliwe[0].n}).`)
  return wynik
}

// ---------- otwarcia ----------

interface Wariantowy { id: string }
/**
 * Które warianty powtórzyć dziś: najpierw zaległe, potem nowe z dwóch wybranych kursów,
 * na zmianę białymi i czarnymi.
 */
export function wybierzWarianty<T extends Wariantowy>(biale: T[], czarne: T[], inne: T[], k: Karty, ile: number, teraz = new Date()): T[] {
  const zalegle = [...biale, ...czarne, ...inne].filter((w) => doPowtorki(k[w.id], teraz))
  const nowe: T[] = []
  const b = biale.filter((w) => !k[w.id]), c = czarne.filter((w) => !k[w.id])
  for (let i = 0; i < Math.max(b.length, c.length); i++) nowe.push(...[b[i], c[i]].filter(Boolean))
  // bez zaległych i nowych: warianty z najbliższym terminem
  const reszta = [...biale, ...czarne].filter((w) => k[w.id] && !doPowtorki(k[w.id], teraz)).sort((x, y) => k[x.id].due.getTime() - k[y.id].due.getTime())
  return [...new Set([...zalegle, ...nowe, ...reszta])].slice(0, ile)
}

// ---------- analiza i pomiar ----------

export const bledyPartii = (bledy: Blad[], partiaId: string) => bledy.filter((b) => b.partiaId === partiaId && !b.teoria).sort((a, b) => b.strata - a.strata).slice(0, 3)

/** Partia z planu liczy się, gdy jest skończona i nie została oddana po kilku ruchach. */
export const partiaZaliczona = (p: Partia) => {
  const w = wynikPartii(p)
  return !!w && (p.ruchy.length >= 20 || w.powod === 'mat')
}

export const blitze = (partie: Partia[]) => partie.filter((p) => p.chessCom?.tempo === 'blitz').sort((a, b) => a.data.localeCompare(b.data))

export const MIN_PARTII = 5
export interface Grube { naSto: number; partii: number; ruchow: number }

/** Grube błędy (strata od 0,20) na 100 Twoich ocenionych ruchów; null, gdy partii jest za mało. */
export function grube(partie: Partia[]): Grube | null {
  let ruchow = 0, ile = 0, policzone = 0
  for (const p of partie) {
    const moje = p.ruchy.filter((_, i) => (i % 2 === 0 ? 'w' : 'b') === p.kolorGracza)
    if (!moje.length || moje.some((r) => !r.ocena)) continue // tylko w całości ocenione
    policzone++
    ruchow += moje.length
    ile += moje.filter((r) => r.ocena!.strata >= 0.2).length
  }
  return policzone >= MIN_PARTII ? { naSto: (100 * ile) / ruchow, partii: policzone, ruchow } : null
}

/** „Przed” = blitze sprzed pierwszego dnia planu, „po” = od niego; po 20 ostatnich. */
export function pomiar(partie: Partia[], od: string | undefined) {
  const b = blitze(partie)
  const granica = od ?? '9999'
  return {
    przed: grube(b.filter((p) => dzien(new Date(p.data)) < granica).slice(-20)),
    po: grube(b.filter((p) => dzien(new Date(p.data)) >= granica).slice(-20)),
    rankingi: b.filter((p) => p.chessCom!.mojRanking).map((p) => ({ data: p.data, ranking: p.chessCom!.mojRanking! })),
  }
}
