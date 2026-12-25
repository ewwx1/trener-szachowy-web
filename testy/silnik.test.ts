import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { szansa } from '../src/logika/ocena'
import { analizaPrzed, ocenRuch } from '../src/logika/sedzia'
import { czytajInfo } from '../src/logika/uci'
import { silnikNode } from './silnikNode'

let sf: ReturnType<typeof silnikNode>
beforeAll(() => { sf = silnikNode() })
afterAll(() => sf.zamknij())

// Białe mają hetmana więcej.
const BIALE_LEPSZE = 'rnb1kbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR'

describe('znak oceny Stockfisha', () => {
  it('białe na ruchu z przewagą: wynik dodatni', async () => {
    const [l] = await analizaPrzed(sf, { start: `${BIALE_LEPSZE} w KQkq - 0 1`, ruchy: [] })
    expect(szansa(l)).toBeGreaterThan(0.9)
  })
  it('czarne na ruchu przy przewadze białych: wynik ujemny (perspektywa strony na ruchu)', async () => {
    const [l] = await analizaPrzed(sf, { start: `${BIALE_LEPSZE} b KQkq - 0 1`, ruchy: [] })
    expect(szansa(l)).toBeLessThan(0.1)
  })
  it('pasek dostaje ocenę z perspektywy białych po ruchu obu kolorów', async () => {
    for (const [strona, ruch] of [['w', 'g1f3'], ['b', 'g8f6']]) {
      const o = await ocenRuch(sf, {}, { start: `${BIALE_LEPSZE} ${strona} KQkq - 0 1`, ruchy: [] }, ruch)
      expect(szansa(o.dlaBialych), strona).toBeGreaterThan(0.9)
    }
  })
  it('ta sama pozycja daje zawsze tę samą ocenę', async () => {
    const p = { ruchy: ['e2e4', 'e7e5'] }
    expect(await analizaPrzed(sf, p)).toEqual(await analizaPrzed(sf, p))
  })
})

describe('mat i pat przez silnik', () => {
  it('mat w jednym: czarne', async () => {
    const p = { ruchy: ['f2f3', 'e7e5', 'g2g4'] }
    const o = await ocenRuch(sf, {}, p, 'd8h4')
    expect(o.etykieta).toBe('najlepszy')
    expect(o.dlaBialych.mate).toBeLessThan(0)
    expect(o.kara).toBeNull()
  })
  it('mat w jednym: białe', async () => {
    const o = await ocenRuch(sf, {}, { start: '6k1/5ppp/8/8/8/8/8/R5K1 w - - 0 1', ruchy: [] }, 'a1a8')
    expect(o.strata).toBe(0)
    expect(o.dlaBialych.mate).toBeGreaterThan(0)
  })
  it('pat z wygranej pozycji to gruby błąd', async () => {
    const o = await ocenRuch(sf, {}, { start: '7k/8/6K1/8/8/8/8/5Q2 w - - 0 1', ruchy: [] }, 'f1f7')
    expect(o.etykieta).toBe('grubyBlad')
    expect(o.eZagrany).toBe(0.5)
  })
})

describe('czytanie linii UCI', () => {
  it('pomija oceny lowerbound i upperbound', () => {
    expect(czytajInfo('info depth 5 multipv 1 score cp 35 lowerbound nodes 1 pv e2e4')).toBeNull()
    expect(czytajInfo('info depth 5 multipv 2 score mate -3 nodes 1 pv e2e4 e7e5')).toEqual({ nr: 2, linia: { mate: -3, pv: ['e2e4', 'e7e5'] } })
  })
})
