import { Chess } from 'chess.js'
import { epd, wykonaj, type Pozycja } from './szachy'

/** EPD -> nazwa debiutu ("" = pozycja po drodze). Na tym etapie z listy nazw lichess-org/chess-openings. */
export type Ksiazka = Record<string, string>

export const wKsiazce = (k: Ksiazka, fen: string) => Object.hasOwn(k, epd(fen))

/** Nazwa najgłębszej nazwanej pozycji w partii. */
export function nazwaDebiutu(k: Ksiazka, p: Pozycja): string {
  const gra = p.start ? new Chess(p.start) : new Chess()
  let nazwa = ''
  for (const u of p.ruchy) {
    wykonaj(gra, u)
    nazwa = k[epd(gra.fen())] || nazwa
  }
  return nazwa
}
