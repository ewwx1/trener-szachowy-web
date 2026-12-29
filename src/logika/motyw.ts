// Motyw taktyczny linii ruchów: tylko to, co da się udowodnić na planszy. Klucze jak w bazie zadań Lichess.
// Skuteczność mierzy testy/motyw.test.ts na zadaniach, które mają motywy wpisane przez Lichess.
import { Chess, type Color, type Move, type PieceSymbol, type Square } from 'chess.js'
import { WARTOSC, wykonaj, zyskNaPolu } from './szachy'

export interface Motyw {
  klucz: string
  /** zdanie bez kropki, np. "widełki: skoczek c7 atakuje króla e8 i wieżę a8" */
  opis: string
}

export const MIANOWNIK: Record<PieceSymbol, string> = { p: 'pionek', n: 'skoczek', b: 'goniec', r: 'wieża', q: 'hetman', k: 'król' }
export const BIERNIK: Record<PieceSymbol, string> = { p: 'pionka', n: 'skoczka', b: 'gońca', r: 'wieżę', q: 'hetmana', k: 'króla' }

export const lista = (x: string[]) => (x.length < 2 ? x.join('') : `${x.slice(0, -1).join(', ')} i ${x.at(-1)}`)
const inny = (k: Color): Color => (k === 'w' ? 'b' : 'w')

/** Pola leżące ściśle między dwoma polami na jednej linii, wierszu albo przekątnej. */
function miedzy(a: string, b: string): string[] {
  const [x1, y1, x2, y2] = [a.charCodeAt(0), Number(a[1]), b.charCodeAt(0), Number(b[1])]
  const dx = x2 - x1, dy = y2 - y1
  if (dx && dy && Math.abs(dx) !== Math.abs(dy)) return []
  const n = Math.max(Math.abs(dx), Math.abs(dy))
  return Array.from({ length: Math.max(0, n - 1) }, (_, i) => String.fromCharCode(x1 + Math.sign(dx) * (i + 1)) + (y1 + Math.sign(dy) * (i + 1)))
}

interface Krok { przed: string; m: Move; po: string }

export function kroki(fen: string, pv: string[]): Krok[] {
  const gra = new Chess(fen)
  return pv.map((u) => { const przed = gra.fen(); const m = wykonaj(gra, u); return { przed, m, po: gra.fen() } })
}

function mat(k: Krok[]): Motyw | null {
  const ost = k.at(-1)!
  const gra = new Chess(ost.po)
  if (k.length % 2 === 0 || !gra.isCheckmate()) return null
  const n = (k.length + 1) / 2
  const przegrany = gra.turn()
  const krol = gra.findPiece({ type: 'k', color: przegrany })[0]
  const rzad = przegrany === 'w' ? '1' : '8'
  const przed = [-1, 0, 1].map((d) => String.fromCharCode(krol.charCodeAt(0) + d) + (przegrany === 'w' ? 2 : 7)).filter((p) => /^[a-h]/.test(p)) as Square[]
  if ((ost.m.piece === 'r' || ost.m.piece === 'q') && krol[1] === rzad && ost.m.to[1] === rzad && przed.every((p) => gra.get(p)?.color === przegrany && !gra.attackers(p, inny(przegrany)).length))
    return { klucz: 'backRankMate', opis: `mat na ostatniej linii${n > 1 ? ` w ${n} ruchach` : ''}` }
  return { klucz: n <= 3 ? `mateIn${n}` : 'mate', opis: `mat w ${n}` }
}

/** Pierwszy ruch bije figurę, której nikt nie broni. */
function wiszaca([{ m, po }]: Krok[]): Motyw | null {
  if (!m.captured || m.captured === 'p') return null
  const gra = new Chess(po)
  if (gra.attackers(m.to, inny(m.color)).length) return null
  return { klucz: 'hangingPiece', opis: `${MIANOWNIK[m.captured]} ${m.to} ${m.captured === 'r' ? 'była niebroniona' : 'był niebroniony'}` }
}

/** Figura atakuje dwa cele naraz i następnym ruchem bije jeden z nich. */
function widelki(k: Krok[]): Motyw | null {
  for (let i = 0; i + 2 < k.length; i += 2) {
    const { m, po } = k[i]
    const nast = k[i + 2].m
    if (m.piece === 'k' || nast.from !== m.to || !nast.captured) continue
    const gra = new Chess(po)
    const rywal = inny(m.color)
    const figura = m.promotion ?? m.piece
    const cele = gra.board().flat().filter((f) => f && f.color === rywal && gra.attackers(f.square, m.color).includes(m.to) &&
      (f.type === 'k' || WARTOSC[f.type] > WARTOSC[figura] || (f.type !== 'p' && !gra.attackers(f.square, rywal).length))).map((f) => f!)
    if (cele.length < 2 || !cele.some((c) => c.square === nast.to) || zyskNaPolu(gra, m.to) > 0) continue
    cele.sort((a, b) => WARTOSC[b.type] - WARTOSC[a.type])
    return { klucz: 'fork', opis: `widełki: ${MIANOWNIK[figura]} ${m.to} atakuje ${lista(cele.map((c) => `${BIERNIK[c.type]} ${c.square}`))}` }
  }
  return null
}

/** Ruch odsłania linię figurze stojącej z tyłu, a ona następnym ruchem bije. */
function odslona(k: Krok[]): Motyw | null {
  for (let i = 0; i + 2 < k.length; i += 2) {
    const { m, po } = k[i]
    const nast = k[i + 2].m
    if (!nast.captured || nast.from === m.to || nast.to === m.to || !['b', 'r', 'q'].includes(nast.piece)) continue
    const gra = new Chess(po)
    if (gra.get(nast.to)?.type !== nast.captured || !miedzy(nast.from, nast.to).includes(m.from) || !gra.attackers(nast.to, m.color).includes(nast.from)) continue
    return { klucz: 'discoveredAttack', opis: `atak z odsłony: ${MIANOWNIK[m.piece]} schodzi z linii, a ${MIANOWNIK[nast.piece]} ${nast.from} atakuje ${BIERNIK[nast.captured]} ${nast.to}` }
  }
  return null
}

/** Ważniejsza figura musi zejść z linii, a za nią stoi słabsza. */
function przebicie(k: Krok[]): Motyw | null {
  for (let i = 2; i < k.length; i += 2) {
    const { m } = k[i]
    const ucieczka = k[i - 1].m
    if (!m.captured || !['b', 'r', 'q'].includes(m.piece) || m.to === ucieczka.to || !miedzy(m.from, m.to).includes(ucieczka.from)) continue
    const przed = new Chess(k[i - 1].przed)
    if (WARTOSC[ucieczka.piece] <= WARTOSC[m.captured] || !przed.attackers(ucieczka.from, m.color).includes(m.from)) continue
    return { klucz: 'skewer', opis: `${MIANOWNIK[m.piece]} atakuje ${BIERNIK[ucieczka.piece]} ${ucieczka.from}, a za ${ucieczka.piece === 'r' ? 'nią' : 'nim'} stoi ${MIANOWNIK[m.captured]} ${m.to}` }
  }
  return null
}

/** Figury koloru `kolor` związane z własnym królem: pole, linia od króla do wiążącej figury i ta figura. */
function zwiazane(gra: Chess, kolor: Color): { pole: Square; linia: Square[] }[] {
  const krol = gra.findPiece({ type: 'k', color: kolor })[0]
  const wynik: { pole: Square; linia: Square[] }[] = []
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    let pole: Square | null = null
    const linia: Square[] = []
    for (let x = krol.charCodeAt(0) + dx, y = Number(krol[1]) + dy; x >= 97 && x <= 104 && y >= 1 && y <= 8; x += dx, y += dy) {
      const s = (String.fromCharCode(x) + y) as Square
      linia.push(s)
      const f = gra.get(s)
      if (!f) continue
      if (!pole) { if (f.color !== kolor) break; pole = s; continue }
      if (f.color !== kolor && (f.type === 'q' || f.type === (dx && dy ? 'b' : 'r'))) wynik.push({ pole, linia })
      break
    }
  }
  return wynik
}

/**
 * Związanie z królem, które robi różnicę: związana figura nie może zbić czegoś cenniejszego albo niebronionego,
 * albo sama jest atakowana wzdłuż linii i nie ma jak uciec. Pierwszeństwo ma to, z którego linia potem korzysta.
 */
function zwiazanie(k: Krok[]): Motyw | null {
  let zapas: Motyw | null = null
  for (let i = 0; i < k.length; i += 2) {
    const { m, po } = k[i]
    const rywal = inny(m.color)
    const gra = new Chess(po)
    const przypiete = zwiazane(gra, rywal)
    // bicie, którego nie da się odbić, bo wszyscy obrońcy są związani
    if (m.captured && !gra.isCheck() && !gra.moves({ verbose: true }).some((x) => x.to === m.to)) {
      const obroncy = gra.attackers(m.to, rywal).filter((p) => gra.get(p)?.type !== 'k')
      if (obroncy.length && obroncy.every((p) => przypiete.some((z) => z.pole === p))) {
        const f = gra.get(obroncy[0])!.type
        return { klucz: 'pin', opis: `${MIANOWNIK[f]} ${obroncy[0]} nie może odbić, bo ${f === 'r' ? 'jest związana' : 'jest związany'} z królem` }
      }
    }
    for (const { pole, linia } of przypiete) {
      const f = gra.get(pole)!.type
      const zwiazany = `związanie: ${MIANOWNIK[f]} ${pole} ${f === 'r' ? 'jest związana' : 'jest związany'} z królem`
      for (const c of gra.board().flat()) {
        if (!c || c.color !== m.color || linia.includes(c.square) || !gra.attackers(c.square, rywal).includes(pole)) continue
        if (c.type !== 'k' && WARTOSC[c.type] <= WARTOSC[f] && gra.attackers(c.square, m.color).length) continue
        const motyw = { klucz: 'pin', opis: `${zwiazany}, więc nie może zbić ${c.type === 'p' ? 'pionka' : BIERNIK[c.type]} ${c.square}` }
        if (c.square === m.to || k[i + 2]?.m.from === c.square) return motyw
        zapas ??= motyw
      }
      for (const a of gra.attackers(pole, m.color)) {
        if (!linia.includes(a)) continue
        const lepsza = WARTOSC[f] > WARTOSC[gra.get(a)!.type]
        const wisi = !gra.attackers(pole, rywal).length && !gra.attackers(a, rywal).includes(pole)
        if (!lepsza && !wisi) continue
        const motyw = { klucz: 'pin', opis: `${zwiazany}, a atakuje ${f === 'r' ? 'ją' : 'go'} ${MIANOWNIK[gra.get(a)!.type]} ${a}` }
        if (k.some((x, j) => j > i && j % 2 === 0 && x.m.captured && x.m.to === pole)) return motyw
        zapas ??= motyw
      }
    }
  }
  return zapas
}

function promocja(k: Krok[]): Motyw | null {
  const x = k.find(({ m }, i) => i % 2 === 0 && m.promotion)
  return x ? { klucz: 'promotion', opis: `pionek dochodzi do ${x.m.to} i zamienia się w ${BIERNIK[x.m.promotion!]}` } : null
}

/** Główny motyw linii, w której strona na ruchu coś zdobywa; null, gdy nie ma pewnego. */
export function motywLinii(fen: string, pv: string[]): Motyw | null {
  if (!pv.length) return null
  const k = kroki(fen, pv)
  return mat(k) ?? wiszaca(k) ?? widelki(k) ?? przebicie(k) ?? odslona(k) ?? zwiazanie(k) ?? promocja(k)
}
