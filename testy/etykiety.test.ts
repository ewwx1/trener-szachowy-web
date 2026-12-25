// Etykiety na prawdziwych pozycjach, liczone prawdziwym Stockfishem (te same ustawienia co w aplikacji).
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { Etykieta } from '../src/logika/ocena'
import { ocenRuch } from '../src/logika/sedzia'
import type { Pozycja } from '../src/logika/szachy'
import { ksiazka, silnikNode } from './silnikNode'

let sf: ReturnType<typeof silnikNode>
const k = ksiazka()
beforeAll(() => { sf = silnikNode() })
afterAll(() => sf.zamknij())

const fen = (start: string): Pozycja => ({ start, ruchy: [] })
const po = (...ruchy: string[]): Pozycja => ({ ruchy })
const START = po()
const E4E5 = po('e2e4', 'e7e5')
const WLOSKA = po('e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'g8f6')
const GAMBIT = po('d2d4', 'd7d5', 'c2c4', 'e7e6', 'b1c3', 'g8f6')

const PRZYPADKI: Record<Exclude<Etykieta, 'przeoczenie'>, [string, Pozycja, string][]> = {
  ksiazkowy: [['1.e4', START, 'e2e4'], ['2.Sf3', E4E5, 'g1f3'], ['4.d3 we włoskiej', WLOSKA, 'd2d3']],
  genialny: [
    ['mat Legala', fen('rn1qkbnr/ppp2p1p/3p2p1/4p3/2B1P1b1/2N2N2/PPPP1PPP/R1BQK2R w KQkq - 0 1'), 'f3e5'],
    ['partia operowa', fen('4kb1r/p2n1ppp/4q3/4p1B1/4P3/1Q6/PPP2PPP/2KR4 w k - 0 1'), 'b3b8'],
    ['grecki dar', fen('rnbq1rk1/pppn1ppp/4p3/3pP3/1b1P4/2NB1N2/PPP2PPP/R1BQK2R w KQ - 0 1'), 'd3h7'],
    ['mat Bodena', fen('2kr1b1r/pp1npppp/2p1bn2/7q/5B2/2NB1Q1P/PPP1N1P1/2KR3R w - - 0 1'), 'f3c6'],
  ],
  swietny: [
    ['jedyne widełki', fen('2q3k1/5ppp/8/3N4/8/8/5PPP/3R2K1 w - - 0 1'), 'd5e7'],
    ['jedyna obrona czarnych', fen('6k1/5ppp/8/8/8/8/r4PPP/1Q4K1 b - - 0 1'), 'a2a8'],
    ['jedyny ruch w końcówce', fen('8/8/1p6/p1p5/P1P2k2/1P6/5K2/8 w - - 0 1'), 'f2e2'],
  ],
  najlepszy: [
    ['wzięcie niebronionego hetmana', fen('4k3/8/8/3q4/8/4N3/8/4K3 w - - 0 1'), 'e3d5'],
    ['mat w jednym', fen('r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4'), 'h5f7'],
    ['opozycja', fen('8/5k2/8/5K2/5P2/8/8/8 w - - 0 1'), 'f5g5'],
  ],
  bardzoDobry: [
    ['wolniejszy mat', fen('6k1/5ppp/8/8/8/1q6/5PPP/1Q1R2K1 w - - 0 1'), 'b1b3'],
    ['mat innym sposobem', fen('6k1/5ppp/8/8/8/2n5/5PPP/1R1Q2K1 w - - 0 1'), 'd1d2'],
    ['wolniejsza wygrana', fen('2kr4/ppp5/8/8/8/5q2/PPP3PP/2KR3R w - - 0 1'), 'g2f3'],
  ],
  dobry: [['2...h3', E4E5, 'h2h3'], ['a3 w gambicie hetmańskim', GAMBIT, 'a2a3'], ['h3 w gambicie hetmańskim', GAMBIT, 'h2h3']],
  niedokladnosc: [['e4 w gambicie hetmańskim', GAMBIT, 'e2e4'], ['2.g3', E4E5, 'g2g3'], ['2.f4', E4E5, 'f2f4']],
  blad: [['2.b4', E4E5, 'b2b4'], ['2.g4', E4E5, 'g2g4'], ['Sb5 w gambicie', GAMBIT, 'c3b5']],
  grubyBlad: [
    ['goniec na a6 pod bicie', E4E5, 'f1a6'],
    ['goniec na a6 we włoskiej', WLOSKA, 'c4a6'],
    ['skoczek pod bicie', GAMBIT, 'c3e4'],
    ['pat', fen('7k/8/6K1/8/8/8/8/5Q2 w - - 0 1'), 'f1f7'],
  ],
}

describe.each(Object.entries(PRZYPADKI))('%s', (etykieta, przypadki) => {
  it.each(przypadki)('%s', async (_, p, uci) => {
    expect((await ocenRuch(sf, k, p, uci)).etykieta).toBe(etykieta)
  })
})

describe('przeoczenie: rywal się podstawił, a gracz tego nie wziął', () => {
  it.each([
    ['nie bije hetmana na g5 (d3)', ['e2e4', 'e7e5', 'g1f3', 'd8g5'], 'd2d3'],
    ['nie bije hetmana na g5 (Sc3)', ['e2e4', 'e7e5', 'g1f3', 'd8g5'], 'b1c3'],
    ['nie bije gońca na h3', ['d2d4', 'd7d5', 'g1f3', 'c8h3'], 'e2e3'],
  ])('%s', async (_, ruchy, uci) => {
    const mojPoprzedni = await ocenRuch(sf, k, po(...ruchy.slice(0, -2)), ruchy.at(-2)!)
    const o = await ocenRuch(sf, k, po(...ruchy), uci, undefined, mojPoprzedni.eZagrany)
    expect(o.etykieta).toBe('przeoczenie')
  })
})

describe('poświęcenia, które NIE są genialne', () => {
  it.each([
    ['skoczek "pod wieżą", ale broniony', '3rk3/8/8/8/8/2P5/8/1N2K3 w - - 0 1', 'b1d2'],
    ['fałszywa ofiara hetmana', '3r2k1/5ppp/8/8/8/8/1Q3PPP/4R1K1 w - - 0 1', 'b2b8'],
    ['ofiara, gdy inny ruch i tak matował', '5r1k/6pp/7N/3Q4/8/8/6PP/6K1 w - - 0 1', 'd5g8'],
  ])('%s', async (_, f, uci) => {
    expect((await ocenRuch(sf, k, fen(f), uci)).etykieta).not.toBe('genialny')
  })
})
