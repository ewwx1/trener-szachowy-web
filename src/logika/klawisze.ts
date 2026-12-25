// Wybieranie figury klawiaturą: litera wskazuje rodzaj, spacja przechodzi do następnej takiej samej.
import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js'
import { celePremove } from './premove'

/** Litery angielskie jak w zapisie partii i polskie. Nie kolidują ze sobą. */
const LITERY: Record<string, PieceSymbol> = { k: 'k', q: 'q', h: 'q', r: 'r', w: 'r', b: 'b', g: 'b', n: 'n', s: 'n', p: 'p' }

export const figuraKlawisza = (klawisz: string): PieceSymbol | null => LITERY[klawisz.toLowerCase()] ?? null

/** Pola figur danego rodzaju: najpierw te, które mają ruch, a w obu grupach od linii a do h. */
export function polaFigur(fen: string, kolor: Color, typ: PieceSymbol): Square[] {
  const gra = new Chess(fen, { skipValidation: true })
  const wlasnaTura = gra.turn() === kolor
  const maRuch = (p: Square) => (wlasnaTura ? gra.moves({ square: p }).length > 0 : celePremove(fen, p).some((c) => gra.get(c as Square)?.color !== kolor))
  const pola = gra.findPiece({ type: typ, color: kolor }).sort()
  return [...pola.filter(maRuch), ...pola.filter((p) => !maRuch(p))]
}

/** Następna figura tego rodzaju po `teraz` (w kółko); bez wyboru albo przy innym rodzaju pierwsza. */
export function nastepnaFigura(fen: string, kolor: Color, typ: PieceSymbol, teraz: string | null): Square | null {
  const pola = polaFigur(fen, kolor, typ)
  return pola[(pola.indexOf(teraz as Square) + 1) % pola.length] ?? null
}
