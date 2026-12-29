// Ruchy zaplanowane na turze rywala. Jak na chess.com: liczy się tylko sposób poruszania figury,
// a legalność sprawdzamy dopiero, gdy przyjdzie nasza kolej.
import { Chess, type Color, type Square } from 'chess.js'

const wczytaj = (fen: string) => new Chess(fen, { skipValidation: true })
const pole = (x: number, y: number) => (x >= 0 && x < 8 && y >= 0 && y < 8 ? ((String.fromCharCode(97 + x) + (y + 1)) as Square) : null)

const PROSTE = [[1, 0], [-1, 0], [0, 1], [0, -1]]
const SKOSNE = [[1, 1], [1, -1], [-1, 1], [-1, -1]]
const SKOCZEK = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]]

/** Pola, na które figura mogłaby pójść, gdyby nic jej nie zasłaniało. */
export function celePremove(fen: string, z: string): string[] {
  const gra = wczytaj(fen)
  const f = gra.get(z as Square)
  if (!f) return []
  const x = z.charCodeAt(0) - 97
  const y = Number(z[1]) - 1
  const wynik: (string | null)[] = []
  const promienie = (kier: number[][], ile: number) => { for (const [dx, dy] of kier) for (let i = 1; i <= ile; i++) wynik.push(pole(x + dx * i, y + dy * i)) }
  if (f.type === 'p') {
    const d = f.color === 'w' ? 1 : -1
    for (const dx of [-1, 0, 1]) wynik.push(pole(x + dx, y + d))
    if (y === (f.color === 'w' ? 1 : 6)) wynik.push(pole(x, y + 2 * d))
  }
  if (f.type === 'n') promienie(SKOCZEK, 1)
  if (f.type === 'b' || f.type === 'q') promienie(SKOSNE, 7)
  if (f.type === 'r' || f.type === 'q') promienie(PROSTE, 7)
  if (f.type === 'k') {
    promienie([...PROSTE, ...SKOSNE], 1)
    const prawa = gra.getCastlingRights(f.color)
    const rzad = f.color === 'w' ? '1' : '8'
    if (z === `e${rzad}`) {
      if (prawa.k) wynik.push(`g${rzad}`)
      if (prawa.q) wynik.push(`c${rzad}`)
    }
  }
  return wynik.filter((p): p is string => p !== null)
}

/** Zamienia przeciągnięcie na UCI (król na własną wieżę = roszada, pion na końcu = hetman). Null, gdy figura tak nie chodzi. */
export function uciPremove(fen: string, z: string, na: string): string | null {
  const gra = wczytaj(fen)
  const f = gra.get(z as Square)
  if (!f) return null
  const cel = gra.get(na as Square)
  const cele = celePremove(fen, z)
  if (f.type === 'k' && cel?.type === 'r' && cel.color === f.color) {
    const g = (na[0] > z[0] ? 'g' : 'c') + z[1]
    if (cele.includes(g)) na = g
  }
  if (!cele.includes(na)) return null
  return z + na + (f.type === 'p' && (na[1] === '8' || na[1] === '1') ? 'q' : '')
}

/** Pozycja do pokazania po zaplanowanym ruchu (bez zmiany strony na ruchu). */
export function poPremove(fen: string, uci: string): string {
  const gra = wczytaj(fen)
  const z = uci.slice(0, 2) as Square
  const na = uci.slice(2, 4) as Square
  const f = gra.remove(z)
  if (!f) return fen
  gra.remove(na)
  gra.put({ type: uci[4] ? 'q' : f.type, color: f.color }, na)
  if (f.type === 'k' && z[0] === 'e' && (na[0] === 'g' || na[0] === 'c')) {
    const w = gra.remove(((na[0] === 'g' ? 'h' : 'a') + z[1]) as Square)
    if (w) gra.put(w, ((na[0] === 'g' ? 'f' : 'd') + z[1]) as Square)
  }
  return gra.fen()
}

export function legalny(fen: string, uci: string): boolean {
  return new Chess(fen).moves({ verbose: true }).some((m) => m.from + m.to + (m.promotion ?? '') === uci)
}

export const kolorNaPolu = (fen: string, p: string): Color | null => wczytaj(fen).get(p as Square)?.color ?? null
