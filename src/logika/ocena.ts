// Ocena ruchu wg sekcji 5 KONTEKST.md. Czyste funkcje, bez silnika i interfejsu.

/** Wynik Stockfisha zawsze z perspektywy strony na ruchu. mate > 0: ta strona matuje. */
export type Wynik = { cp: number; mate?: undefined } | { mate: number; cp?: undefined }

export type Etykieta =
  | 'ksiazkowy' | 'genialny' | 'swietny' | 'najlepszy' | 'bardzoDobry'
  | 'dobry' | 'niedokladnosc' | 'blad' | 'grubyBlad' | 'przeoczenie'

export const NAZWY: Record<Etykieta, string> = {
  ksiazkowy: 'Książkowy',
  genialny: 'Genialny',
  swietny: 'Świetny',
  najlepszy: 'Najlepszy',
  bardzoDobry: 'Bardzo dobry',
  dobry: 'Dobry',
  niedokladnosc: 'Niedokładność',
  blad: 'Błąd',
  grubyBlad: 'Gruby błąd',
  przeoczenie: 'Przeoczenie',
}

export const ZATRZYMUJACE: readonly Etykieta[] = ['niedokladnosc', 'blad', 'grubyBlad', 'przeoczenie']

/** Po tych ruchach bot czeka na decyzję. Niedokładność jest tylko podkreślana. */
export const PAUZUJACE: readonly Etykieta[] = ['blad', 'grubyBlad', 'przeoczenie']

export const PROGI = {
  bardzoDobry: 0.02,
  dobry: 0.05,
  niedokladnosc: 0.1,
  blad: 0.2,
  ksiazka: 0.05,
  swietnyPrzewaga: 0.1,
  genialnyMinE: 0.5,
  genialnyMaxDrugi: 0.97,
  przeoczenieRywal: 0.1,
  przeoczenieStrata: 0.1,
  przeoczenieMinE: 0.4, // "pozycja nadal nieprzegrana"
}

export function naCp(w: Wynik): number {
  if (w.mate !== undefined) return w.mate > 0 ? 1000 : -1000
  return Math.max(-1000, Math.min(1000, w.cp))
}

/** Szansa strony na ruchu, 0..1 (krzywa Lichess). */
export function szansa(w: Wynik): number {
  return 1 / (1 + Math.exp(-0.00368208 * naCp(w)))
}

export const tenSamWynik = (a: Wynik, b: Wynik) => a.cp === b.cp && a.mate === b.mate

export interface DaneOceny {
  najlepszy: Wynik
  zagrany: Wynik
  /** zagrany ruch to pierwszy wybór silnika */
  toRuchSilnika: boolean
  /** najlepsza alternatywa inna niż zagrany ruch; null, gdy nie ma innego ruchu */
  alternatywa: Wynik | null
  wKsiazce: boolean
  poswiecenie: boolean
  /** odbicie albo wzięcie niebronionej figury */
  oczywisty: boolean
  /** strata ostatniego ruchu rywala; null, gdy nieznana */
  stratRywala: number | null
}

export function strata(d: Pick<DaneOceny, 'najlepszy' | 'zagrany' | 'toRuchSilnika'>): number {
  return d.toRuchSilnika ? 0 : Math.max(0, szansa(d.najlepszy) - szansa(d.zagrany))
}

export function etykieta(d: DaneOceny): Etykieta {
  const s = strata(d)
  const e = szansa(d.zagrany)
  const alt = d.alternatywa && szansa(d.alternatywa)

  if (d.wKsiazce && s < PROGI.ksiazka) return 'ksiazkowy'
  if (s <= PROGI.bardzoDobry && d.poswiecenie && e >= PROGI.genialnyMinE &&
      alt !== null && alt < PROGI.genialnyMaxDrugi) return 'genialny'
  if (s <= PROGI.bardzoDobry && !d.oczywisty && alt !== null && e - alt >= PROGI.swietnyPrzewaga) return 'swietny'
  if (d.stratRywala !== null && d.stratRywala >= PROGI.przeoczenieRywal &&
      s >= PROGI.przeoczenieStrata && e >= PROGI.przeoczenieMinE) return 'przeoczenie'

  // Po obcięciu do ±1000 wiele różnych ruchów ma stratę 0, więc "najlepszy" wymaga równej surowej oceny.
  if (d.toRuchSilnika || (s === 0 && tenSamWynik(d.zagrany, d.najlepszy))) return 'najlepszy'
  if (s <= PROGI.bardzoDobry) return 'bardzoDobry'
  if (s < PROGI.dobry) return 'dobry'
  if (s < PROGI.niedokladnosc) return 'niedokladnosc'
  if (s < PROGI.blad) return 'blad'
  return 'grubyBlad'
}
