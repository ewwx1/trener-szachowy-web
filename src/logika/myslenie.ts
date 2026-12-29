// Ile bot "myśli" nad ruchem. To przybliżenie: nie jest zmierzone na ludzkich czasach z partii.
import type { RuchMaia } from '../silniki/maia-bot'
import type { TempoBota } from './opcje'

export interface SytuacjaBota {
  rozklad: RuchMaia[]
  /** numer półruchu w partii, od 0 */
  polruch: number
  /** null = partia bez zegara */
  pozostalo: number | null
  dodatek: number // sekundy
  tempo?: TempoBota
  /** czas na partię z zegarem */
  start?: number
  /** jak wolno bot gra w tej partii, ok. 0,8-1,35; patrz stylCzasu */
  styl?: number
}

/** Bot nigdy nie każe czekać dłużej, licząc od ruchu gracza (razem z oceną ruchu). */
export const MAKS_CZEKANIE = 8_000

const TEMPO: Record<TempoBota, { mnoznik: number; sufit: number }> = {
  szybko: { mnoznik: 0.35, sufit: 1500 },
  normalnie: { mnoznik: 0.8, sufit: 4000 },
  ludzko: { mnoznik: 2, sufit: MAKS_CZEKANIE },
}

/** 0 = jeden oczywisty ruch, 1 = wszystkie ruchy równie prawdopodobne. */
export function wahanie(rozklad: RuchMaia[]): number {
  if (rozklad.length < 2) return 0
  const entropia = -rozklad.reduce((s, r) => (r.p > 0 ? s + r.p * Math.log(r.p) : s), 0)
  // 8 równych kandydatów to już pełne wahanie
  return Math.min(1, entropia / Math.log(Math.min(8, rozklad.length)))
}

/** Stały dla partii: jednego dnia bot gra szybko, innego się guzdrze. */
export function stylCzasu(id: string): number {
  let h = 2166136261
  for (const z of id) h = Math.imul(h ^ z.charCodeAt(0), 16777619) >>> 0
  // co ósma partia to słabszy dzień z zegarem
  return h % 8 === 0 ? 1.7 : 0.8 + (h % 1000) / 1000 * 0.55
}

/**
 * Czas jednego ruchu w partii z zegarem. Bot wydaje go naprawdę: nie potrafi ruszyć szybciej niż człowiek
 * (ok. pół sekundy lub więcej) i nie pilnuje zegara idealnie, więc w długiej końcówce może przekroczyć czas.
 */
function czasZZegarem({ rozklad, polruch, pozostalo, dodatek, start, styl = 1 }: SytuacjaBota & { pozostalo: number; start: number }, los: () => number): number {
  const rozrzut = 0.6 + los() // 0,6 .. 1,6
  const pospiech = pozostalo < start / 6
  // tyle potrzeba, żeby zobaczyć ruch i przestawić figurę; w niedoczasie trochę mniej
  const reakcja = (pospiech ? 300 : 500) + 400 * los()
  const h = wahanie(rozklad)
  let ms = (Math.min(start / 55, pozostalo / 20, 2200) + dodatek * 200) * styl * (0.35 + 1.3 * h * h) * rozrzut
  if (polruch < 12) ms *= 0.45
  // czasem długi namysł nad trudną pozycją
  if (!pospiech && h > 0.5 && los() < 0.06) ms *= 3
  if (rozklad.length < 2) ms = 0
  // sam namysł do 6 s; z oceną ruchu gracz i tak nie czeka dłużej niż ok. 8 s
  return Math.round(Math.min(6000, Math.max(reakcja, ms)))
}

export function czasMyslenia(x: SytuacjaBota, los: () => number = Math.random): number {
  const { rozklad, polruch, pozostalo, dodatek, tempo = 'normalnie', start } = x
  if (pozostalo !== null && start) return czasZZegarem({ ...x, pozostalo, start }, los)
  const rozrzut = 0.6 + los() // 0,6 .. 1,6
  if (rozklad.length < 2) return Math.round(250 * rozrzut)
  const h = wahanie(rozklad)
  const t = TEMPO[tempo]
  let ms = t.mnoznik * 1800 * (0.2 + 1.6 * h * h) * rozrzut
  if (polruch < 12) ms *= 0.35 // debiut gra się z pamięci
  return Math.round(Math.max(300, Math.min(ms, t.sufit)))
}
