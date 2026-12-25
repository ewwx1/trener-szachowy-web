import { Chess, type Square } from 'chess.js'

export type Dzwiek = 'ruch' | 'bicie' | 'szach' | 'roszada' | 'promocja' | 'premove' | 'koniec' | 'start' | 'czas'

const ileFigur = (fen: string) => fen.split(' ')[0].replace(/[^a-z]/gi, '').length

/** Jaki dźwięk pasuje do przejścia między dwiema pozycjami. */
export function dzwiekRuchu(przed: string, po: string, uci: string): Dzwiek {
  const gra = new Chess(po)
  if (gra.isCheck()) return 'szach'
  if (uci[4]) return 'promocja'
  if (ileFigur(po) < ileFigur(przed)) return 'bicie'
  const f = gra.get(uci.slice(2, 4) as Square)
  if (f?.type === 'k' && Math.abs(uci.charCodeAt(0) - uci.charCodeAt(2)) === 2) return 'roszada'
  return 'ruch'
}
