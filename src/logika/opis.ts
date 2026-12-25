// Opis ruchu z samej pozycji: tylko fakty, które da się sprawdzić na planszy. Bez ocen i bez zgadywania planów.
import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js'
import { WARTOSC } from './szachy'

const BIERNIK: Record<PieceSymbol, string> = { p: 'pionka', n: 'skoczka', b: 'gońca', r: 'wieżę', q: 'hetmana', k: 'króla' }
const MIANOWNIK: Record<PieceSymbol, string> = { p: 'pionek', n: 'skoczek', b: 'goniec', r: 'wieża', q: 'hetman', k: 'król' }
const DOPELNIACZ: Record<PieceSymbol, string> = { ...BIERNIK, r: 'wieży', q: 'hetmana' }
const SRODEK: Square[] = ['d4', 'e4', 'd5', 'e5']

const wielka = (s: string) => s[0].toUpperCase() + s.slice(1)
const inny = (k: Color): Color => (k === 'w' ? 'b' : 'w')

/** Figury strony `kolor`, które bije figura stojąca na `z`. */
function atakowane(gra: Chess, z: Square, kolor: Color) {
  return gra.board().flat().filter((f) => f && f.color === kolor && gra.attackers(f.square, inny(kolor)).includes(z)).map((f) => f!)
}

export function opisRuchu(fen: string, san: string): string {
  const gra = new Chess(fen)
  const m = gra.move(san)
  const rywal = inny(m.color)
  const zdania: string[] = []

  if (m.isKingsideCastle()) zdania.push('krótka roszada: król chowa się, wieża wchodzi do gry')
  else if (m.isQueensideCastle()) zdania.push('długa roszada: król chowa się, wieża staje na linii d')
  else if (m.isEnPassant()) zdania.push(`bije pionka w przelocie na ${m.to}`)
  else if (m.captured) zdania.push(`${MIANOWNIK[m.piece]} bije ${BIERNIK[m.captured]} na ${m.to}`)
  else if (m.piece === 'p' && SRODEK.includes(m.to)) zdania.push(`pionek zajmuje pole ${m.to} w środku planszy`)
  else if ((m.piece === 'n' || m.piece === 'b') && m.from[1] === (m.color === 'w' ? '1' : '8')) zdania.push(`${MIANOWNIK[m.piece]} wychodzi do gry na ${m.to}`)
  else zdania.push(`${MIANOWNIK[m.piece]} idzie na ${m.to}`)
  if (m.promotion) zdania.push(`promocja na ${BIERNIK[m.promotion]}`)

  if (gra.isCheckmate()) return `${wielka(zdania[0])}. Mat.`
  if (gra.isCheck()) zdania.push('daje szacha')

  // ataki: figura warta więcej albo bez obrony
  const cele = atakowane(gra, m.to, rywal).filter((f) => f.type !== 'k' && (WARTOSC[f.type] > WARTOSC[m.piece] || !gra.attackers(f.square, rywal).length))
  if (cele.length) zdania.push(`atakuje ${cele.map((f) => `${BIERNIK[f.type]} ${f.square}`).join(' i ')}`)

  // własne figury, które były bite i niebronione, a teraz mają obrońcę
  const przed = new Chess(fen)
  const obronione = gra.board().flat().filter((f) => f && f.color === m.color && f.type !== 'k' && f.square !== m.to &&
    przed.attackers(f.square, rywal).length > 0 && !przed.attackers(f.square, m.color).length && gra.attackers(f.square, m.color).length > 0)
  if (obronione.length) zdania.push(`broni ${obronione.map((f) => `${DOPELNIACZ[f!.type]} ${f!.square}`).join(' i ')}`)

  // droga dla figur z pierwszej linii
  if (m.piece === 'p') {
    const linia = m.color === 'w' ? '1' : '8'
    const otwarte = (['c', 'f'] as const).map((k) => `${k}${linia}` as Square).filter((pole) => {
      const f = gra.get(pole)
      return f?.type === 'b' && f.color === m.color && !ruchy(fen, pole, m.color) && ruchy(gra.fen(), pole, m.color)
    })
    if (otwarte.length) zdania.push(`otwiera drogę gońcowi ${otwarte.join(' i ')}`)
  }

  // podstawka: rywal może bić, a nikt nie broni
  if (!m.captured && gra.moves({ verbose: true }).some((x) => x.to === m.to && x.captured) && !gra.attackers(m.to, m.color).length)
    zdania.push(`${BIERNIK[m.piece]} można teraz zbić i nie ma obrońcy`)

  return `${zdania.map(wielka).join('. ')}.`
}

/** Czy goniec z danego pola ma jakikolwiek ruch (niezależnie od tego, czyja kolej). */
function ruchy(fen: string, pole: Square, kolor: Color): boolean {
  const gra = new Chess(fen)
  const [k, r] = [pole.charCodeAt(0), Number(pole[1])]
  return [[1, 1], [1, -1], [-1, 1], [-1, -1]].some(([dk, dr]) => {
    const cel = `${String.fromCharCode(k + dk)}${r + dr}`
    return /^[a-h][1-8]$/.test(cel) && gra.get(cel as Square)?.color !== kolor
  })
}
