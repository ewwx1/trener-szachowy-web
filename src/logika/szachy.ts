import { Chess, type Move, type PieceSymbol, type Square } from 'chess.js'

export interface Pozycja {
  /** FEN startowy; brak = pozycja początkowa */
  start?: string
  /** ruchy w zapisie UCI */
  ruchy: string[]
}

export const uciRuchu = (m: Pick<Move, 'from' | 'to' | 'promotion'>) => m.from + m.to + (m.promotion ?? '')

export function wykonaj(gra: Chess, uci: string): Move {
  return gra.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
}

export function odtworz(p: Pozycja): Chess {
  const gra = p.start ? new Chess(p.start) : new Chess()
  for (const u of p.ruchy) wykonaj(gra, u)
  return gra
}

/** Ruch `uci`, jeśli to on prowadzi z pozycji `przed` do `po`; null przy cofaniu i skokach między pozycjami. */
export function ruchMiedzy(przed: string, po: string, uci: string): Move | null {
  try {
    const gra = new Chess(przed)
    const m = wykonaj(gra, uci)
    return gra.fen().split(' ')[0] === po.split(' ')[0] ? m : null
  } catch {
    return null
  }
}

export const epd = (fen: string) => fen.split(' ').slice(0, 4).join(' ')

export const WARTOSC: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 }

/** Ile materiału strona na ruchu może wygrać wymianą na polu (tylko legalne bicia). */
export function zyskNaPolu(gra: Chess, pole: Square): number {
  const bicia = gra.moves({ verbose: true }).filter((m) => m.to === pole && m.captured && (!m.promotion || m.promotion === 'q'))
  if (!bicia.length) return 0
  const m = bicia.reduce((a, b) => (WARTOSC[b.piece] < WARTOSC[a.piece] ? b : a))
  const zbite = WARTOSC[m.captured!]
  gra.move(m)
  const zysk = Math.max(0, zbite - zyskNaPolu(gra, pole))
  gra.undo()
  return zysk
}

/** Ta sama pozycja, ale z ruchem rywala: do sprawdzania gróźb. */
export function zDrugaStrona(fen: string): Chess {
  const c = fen.split(' ')
  c[1] = c[1] === 'w' ? 'b' : 'w'
  c[3] = '-'
  return new Chess(c.join(' '), { skipValidation: true })
}

/**
 * Czy ruch oddaje figurę (nie pionka): po nim rywal może legalnie wygrać co najmniej 2 punkty
 * materiału netto, czego nie mógł zrobić przed ruchem.
 */
export function jestPoswieceniem(fenPrzed: string, uci: string): boolean {
  const gra = new Chess(fenPrzed)
  const przed = zDrugaStrona(fenPrzed)
  const ruch = wykonaj(gra, uci)
  const zbite = ruch.captured ? WARTOSC[ruch.captured] : 0

  for (const wiersz of gra.board()) {
    for (const f of wiersz) {
      if (!f || f.color !== ruch.color || f.type === 'p' || f.type === 'k') continue
      const zysk = zyskNaPolu(gra, f.square)
      if (zysk === 0) continue
      const poprzednie = f.square === ruch.to ? ruch.from : f.square
      if (zyskNaPolu(przed, poprzednie) >= zysk) continue // figura wisiała już wcześniej

      // Rywal bierze, a my sprawdzamy, czy od razu odzyskujemy coś gdzie indziej.
      const bicie = gra.moves({ verbose: true }).filter((m) => m.to === f.square && m.captured)
        .reduce((a, b) => (WARTOSC[b.piece] < WARTOSC[a.piece] ? b : a))
      gra.move(bicie)
      const cele = new Set(gra.moves({ verbose: true }).filter((m) => m.captured && m.to !== f.square).map((m) => m.to))
      const odzysk = Math.max(0, ...[...cele].map((c) => zyskNaPolu(gra, c)))
      gra.undo()

      if (zysk - zbite - odzysk >= 2) return true
    }
  }
  return false
}

/** Odbicie na polu, gdzie rywal właśnie bił, albo wzięcie figury, której nikt nie broni. */
export function jestOczywisty(p: Pozycja, uci: string): boolean {
  const gra = odtworz(p)
  const ostatni = gra.history({ verbose: true }).at(-1)
  const ruch = wykonaj(gra, uci)
  if (!ruch.captured) return false
  if (ostatni?.captured && ostatni.to === ruch.to) return true
  const odbicie = gra.moves({ verbose: true }).some((m) => m.to === ruch.to && m.captured)
  return !odbicie && ruch.captured !== 'p'
}

/**
 * Roszada przez wskazanie króla, a potem własnej wieży: zwraca pole, na które idzie król.
 * Dla innych par pól oddaje cel bez zmian.
 */
export function celRoszady(gra: Chess, z: Square, na: Square): Square {
  const krol = gra.get(z)
  const wieza = gra.get(na)
  if (krol?.type !== 'k' || wieza?.type !== 'r' || wieza.color !== krol.color || z[1] !== na[1]) return na
  return `${na > z ? 'g' : 'c'}${z[1]}` as Square
}

export function koniec(gra: Chess): { wynik: '1-0' | '0-1' | '1/2-1/2'; powod: string } | null {
  if (gra.isCheckmate()) return { wynik: gra.turn() === 'w' ? '0-1' : '1-0', powod: 'mat' }
  if (gra.isStalemate()) return { wynik: '1/2-1/2', powod: 'pat' }
  if (gra.isInsufficientMaterial()) return { wynik: '1/2-1/2', powod: 'za mało materiału' }
  if (gra.isThreefoldRepetition()) return { wynik: '1/2-1/2', powod: 'trzykrotne powtórzenie' }
  if (gra.isDraw()) return { wynik: '1/2-1/2', powod: 'zasada 50 ruchów' }
  return null
}
