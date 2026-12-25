import { describe, expect, it } from 'vitest'
import { figuraKlawisza, nastepnaFigura, polaFigur } from '../src/logika/klawisze'
import { ruchMiedzy } from '../src/logika/szachy'

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

describe('wybór figury klawiaturą', () => {
  it('litery angielskie i polskie', () => {
    expect(['k', 'Q', 'h', 'r', 'w', 'b', 'g', 'n', 's', 'p', 'e'].map(figuraKlawisza)).toEqual(['k', 'q', 'q', 'r', 'r', 'b', 'b', 'n', 'n', 'p', null])
  })
  it('spacja chodzi w kółko po takich samych figurach', () => {
    const b = nastepnaFigura(START, 'w', 'n', null)
    expect(b).toBe('b1')
    expect(nastepnaFigura(START, 'w', 'n', b)).toBe('g1')
    expect(nastepnaFigura(START, 'w', 'n', 'g1')).toBe('b1')
    expect(nastepnaFigura(START, 'w', 'k', 'e1')).toBe('e1')
    expect(nastepnaFigura(START, 'w', 'q', 'b1')).toBe('d1') // inny rodzaj zaczyna od początku
  })
  it('najpierw figury, które mają ruch, a brak figury daje null', () => {
    // wieża a1 zamknięta, h1 ma ruch
    const fen = '4k3/8/8/8/8/8/P7/RN2K2R w K - 0 1'
    expect(polaFigur(fen, 'w', 'r')).toEqual(['h1', 'a1'])
    expect(nastepnaFigura(fen, 'w', 'q', null)).toBeNull()
  })
  it('działa też na turze rywala (premove)', () => {
    expect(polaFigur(START, 'b', 'n')).toEqual(['b8', 'g8'])
  })
})

describe('ruch między pozycjami', () => {
  const przed = '4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1'
  const po = '4k3/8/8/3P4/8/8/8/4K3 b - - 0 1'
  it('rozpoznaje bicie, a przy cofaniu nic', () => {
    expect(ruchMiedzy(przed, po, 'e4d5')?.captured).toBe('p')
    expect(ruchMiedzy(po, przed, 'e4d5')).toBeNull()
    expect(ruchMiedzy(przed, '4k3/8/8/8/8/8/8/4K3 w - - 0 1', 'e4d5')).toBeNull()
  })
})
