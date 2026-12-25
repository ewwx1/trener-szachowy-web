// Debiut bota: ruchy z prawdziwych partii ludzi o podobnym Elo (plik tworzy scripts/statystyki-debiutow.ts).
import { Chess } from 'chess.js'
import { epd } from './szachy.ts'

/** Środki przedziałów Elo (skala Lichess), dla których policzone są ruchy. */
export const SRODKI = [900, 1100, 1300, 1500, 1700, 1900] as const

export const przedzial = (elo: number) =>
  SRODKI.reduce((naj, s, i) => (Math.abs(s - elo) < Math.abs(SRODKI[naj] - elo) ? i : naj), 0)

/** pozycja -> dla każdego przedziału Elo: ruch UCI -> liczba partii */
export type RuchyLudzi = Record<string, Record<string, number>[]>

/** Częstości ruchów ludzi, od najczęstszego. Null, gdy w tym przedziale Elo jest za mało partii. */
export function rozkladZPartii(ruchy: RuchyLudzi, fen: string, elo: number): { uci: string; san: string; p: number }[] | null {
  const m = Object.entries(ruchy[epd(fen)]?.[przedzial(elo)] ?? {})
  if (!m.length) return null
  const suma = m.reduce((s, [, n]) => s + n, 0)
  const san = new Map(new Chess(fen).moves({ verbose: true }).map((r) => [r.from + r.to + (r.promotion ?? ''), r.san]))
  return m.map(([uci, n]) => ({ uci, san: san.get(uci)!, p: n / suma })).sort((a, b) => b.p - a.p)
}
