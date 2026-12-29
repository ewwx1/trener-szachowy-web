import { describe, expect, it } from 'vitest'
import { jestOczywisty, jestPoswieceniem } from '../src/logika/szachy'

describe('poświęcenie figury', () => {
  it.each([
    ['goniec na h7', 'rnbq1rk1/pppn1ppp/4p3/3pP3/1b1P4/2NB1N2/PPP2PPP/R1BQK2R w KQ - 0 1', 'd3h7'],
    ['hetman na b8 (partia operowa)', '4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 0 1', 'b3b8'],
    ['mat Legala: hetman zostaje', 'rn1qkbnr/ppp2p1p/3p2p1/4p3/2B1P1b1/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 0 1', 'f3e5'],
  ])('tak: %s', (_, fen, uci) => expect(jestPoswieceniem(fen, uci)).toBe(true))

  it.each([
    ['wymiana skoczka za skoczka', 'rnbqkb1r/pppp1ppp/5n2/4p3/4P3/2N5/PPPP1PPP/R1BQKBNR w KQkq - 0 1', 'g1f3'],
    ['pionek, nie figura (gambit)', 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 1', 'f2f4'],
    ['skoczek "wisi" pod wieżą, ale jest broniony', '3rk3/8/8/8/8/2P5/8/1N2K3 w - - 0 1', 'b1d2'],
    ['figura wisiała już wcześniej', '4k3/8/8/4p3/3N4/8/8/R3K3 w - - 0 1', 'a1a2'],
    ['bicie większej figury', '4k3/8/2p5/3q4/8/2N5/8/4K3 w - - 0 1', 'c3d5'],
    ['atakujący jest związany', '4k3/4r3/8/8/8/2N5/8/4RK2 w - - 0 1', 'c3d5'],
  ])('nie: %s', (_, fen, uci) => expect(jestPoswieceniem(fen, uci)).toBe(false))
})

describe('ruch oczywisty', () => {
  it('odbicie', () => expect(jestOczywisty({ ruchy: ['e2e4', 'd7d5', 'e4d5'] }, 'd8d5')).toBe(true))
  it('zwykły ruch', () => expect(jestOczywisty({ ruchy: ['e2e4'] }, 'e7e5')).toBe(false))
})
