import { describe, expect, it } from 'vitest'
import { etykieta, naCp, strata, szansa, type DaneOceny } from '../src/logika/ocena'

const d = (x: Partial<DaneOceny>): DaneOceny => ({
  najlepszy: { cp: 0 }, zagrany: { cp: 0 }, toRuchSilnika: false, alternatywa: { cp: 0 },
  wKsiazce: false, poswiecenie: false, oczywisty: false, stratRywala: null, ...x,
})
/** cp dające podaną stratę względem pozycji równej */
const cpDla = (s: number) => -Math.log(1 / (0.5 - s) - 1) / 0.00368208

describe('szansa', () => {
  it('wzór Lichess i obcięcie do ±1000', () => {
    expect(szansa({ cp: 0 })).toBe(0.5)
    expect(szansa({ cp: 5000 })).toBe(szansa({ cp: 1000 }))
    expect(naCp({ mate: 3 })).toBe(1000)
    expect(naCp({ mate: -1 })).toBe(-1000)
  })
})

describe('progi', () => {
  it.each([
    [0.01, 'bardzoDobry'], [0.019, 'bardzoDobry'], [0.03, 'dobry'], [0.07, 'niedokladnosc'],
    [0.15, 'blad'], [0.21, 'grubyBlad'], [0.45, 'grubyBlad'],
  ])('strata %f -> %s', (s, e) => {
    const x = d({ zagrany: { cp: cpDla(s) } })
    expect(strata(x)).toBeCloseTo(s, 6)
    expect(etykieta(x)).toBe(e)
  })
  it('obcięta strata 0 bez równej surowej oceny to "bardzo dobry", nie "najlepszy"', () => {
    expect(etykieta(d({ najlepszy: { cp: 1500 }, zagrany: { cp: 1100 }, alternatywa: { cp: 1500 } }))).toBe('bardzoDobry')
  })
  it('książka tylko przy stracie poniżej 0,05', () => {
    expect(etykieta(d({ wKsiazce: true, zagrany: { cp: cpDla(0.04) } }))).toBe('ksiazkowy')
    expect(etykieta(d({ wKsiazce: true, zagrany: { cp: cpDla(0.07) } }))).toBe('niedokladnosc')
  })
  it('genialny wymaga poświęcenia, E >= 0,5 i braku łatwej wygranej', () => {
    const g = { toRuchSilnika: true, poswiecenie: true, zagrany: { cp: 200 }, alternatywa: { cp: 180 } }
    expect(etykieta(d(g))).toBe('genialny')
    expect(etykieta(d({ ...g, zagrany: { cp: -50 } }))).not.toBe('genialny')
    expect(etykieta(d({ ...g, alternatywa: { cp: 1000 } }))).not.toBe('genialny')
    expect(etykieta(d({ ...g, alternatywa: null }))).not.toBe('genialny')
  })
  it('świetny pomija ruchy oczywiste i wymuszone', () => {
    const s = { toRuchSilnika: true, zagrany: { cp: 0 }, alternatywa: { cp: -300 } }
    expect(etykieta(d(s))).toBe('swietny')
    expect(etykieta(d({ ...s, oczywisty: true }))).toBe('najlepszy')
    expect(etykieta(d({ ...s, alternatywa: null }))).toBe('najlepszy')
  })
  it('przeoczenie tylko po błędzie rywala i gdy pozycja nie jest przegrana', () => {
    const p = { najlepszy: { cp: 400 }, zagrany: { cp: 0 }, stratRywala: 0.3 }
    expect(etykieta(d(p))).toBe('przeoczenie')
    expect(etykieta(d({ ...p, stratRywala: 0.02 }))).toBe('grubyBlad')
    expect(etykieta(d({ ...p, zagrany: { cp: -400 } }))).toBe('grubyBlad')
  })
})
