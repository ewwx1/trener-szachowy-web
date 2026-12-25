// Szacunek Elo za jedną partię. Maia-3 podaje szansę, że człowiek o danym Elo zagrałby dany ruch;
// szukamy Elo, przy którym wszystkie ruchy gracza razem są najbardziej prawdopodobne.
// To nie jest ocena ruchów (tę robi tylko Stockfish).
import type { SzacunekElo } from './partia'

export const SIATKA_ELO = [700, 1000, 1300, 1600, 1900, 2200] as const
export const MIN_DECYZJI = 10

/** założenie na start: przeciętny gracz Lichess, szeroki rozrzut */
export const SREDNIA = 1450
export const ROZRZUT = 500
/** ruchy jednej partii nie są niezależne; waga dobrana na pomiarze, żeby podawany zakres był uczciwy */
export const WAGA = 0.5
/** przy sumowaniu wielu partii ostrożniej: z wagą 0,5 zakres z 10 partii był za wąski */
export const WAGA_WIELU = 0.35

/** Wartość między punktami siatki. */
function miedzy(log: number[], elo: number): number {
  const i = Math.min(SIATKA_ELO.length - 2, Math.max(0, Math.floor((elo - SIATKA_ELO[0]) / 300)))
  const t = (elo - SIATKA_ELO[i]) / 300
  return log[i] * (1 - t) + log[i + 1] * t
}

/** Suma logarytmów z wielu ruchów; jeden dziwny ruch nie może przesądzić o wyniku. */
export const zsumuj = (log: number[][]) => SIATKA_ELO.map((_, i) => log.reduce((s, l) => s + Math.max(l[i], -7), 0))

/** @param log dla każdego ruchu: logarytm szansy w punktach SIATKA_ELO */
export function szacujElo(log: number[][], srednia = SREDNIA, rozrzut = ROZRZUT, waga = WAGA): SzacunekElo | null {
  return log.length < MIN_DECYZJI ? null : zSumy(zsumuj(log), srednia, rozrzut, waga)
}

/** Jeden poziom z wielu partii: każda dokłada swoją sumę, więc zakres się zawęża. */
export const szacujZPartii = (sumy: number[][]): SzacunekElo | null =>
  sumy.length ? zSumy(SIATKA_ELO.map((_, i) => sumy.reduce((s, x) => s + x[i], 0)), SREDNIA, ROZRZUT, sumy.length === 1 ? WAGA : WAGA_WIELU) : null

function zSumy(surowa: number[], srednia = SREDNIA, rozrzut = ROZRZUT, waga = WAGA): SzacunekElo {
  const suma = surowa.map((x) => waga * x)
  const elo: number[] = []
  for (let e = SIATKA_ELO[0]; e <= SIATKA_ELO.at(-1)!; e += 25) elo.push(e)
  const l = elo.map((e) => miedzy(suma, e) - ((e - srednia) / rozrzut) ** 2 / 2)
  const max = Math.max(...l)
  const w = l.map((x) => Math.exp(x - max))
  const razem = w.reduce((a, b) => a + b, 0)
  const kwantyl = (q: number) => { let s = 0; return elo[w.findIndex((x) => (s += x / razem) >= q)] }
  return { elo: Math.round(elo.reduce((s, e, i) => s + e * w[i], 0) / razem), od: kwantyl(0.06), do: kwantyl(0.94) }
}
