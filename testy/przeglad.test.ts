import { Chess } from 'chess.js'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { dodajRuch, cofnijDoGracza, type Partia } from '../src/logika/partia'
import {
  bilans, dalej, fazy, kluczowe, liniaSan, napisWyniku, ocenBrakujace, ruchyDo, wstecz, wykres, zagraj, zdanieOPartii, znaneOceny,
  type Miejsce, type Oceny,
} from '../src/logika/przeglad'
import type { Etykieta } from '../src/logika/ocena'
import type { Ocena } from '../src/logika/sedzia'
import { wczytajOpcje } from '../src/logika/opcje'
import { ksiazka, silnikNode } from './silnikNode'

const o = (etykieta: Etykieta, strata = 0): Ocena => ({ etykieta, strata, eNajlepszy: 0.5, eZagrany: 0.5 - strata, najlepszyRuch: 'e2e4', kara: null, dlaBialych: { cp: 0 } })
const partia = (ruchy: string): Partia => ruchy.split(' ').reduce((p, u) => dodajRuch(p, u), { id: 't', data: '2026-12-22', kolorGracza: 'w', eloBota: 1450, ruchy: [] } as Partia)

describe('przewijanie analizy', () => {
  const glowna = ['e2e4', 'e7e5', 'g1f3']
  const start: Miejsce = { od: 0, wariant: [], k: 0 }

  it('ruch z partii idzie po partii, inny otwiera wariant', () => {
    expect(zagraj(glowna, start, 'e2e4')).toEqual({ od: 1, wariant: [], k: 0 })
    expect(zagraj(glowna, start, 'd2d4')).toEqual({ od: 0, wariant: ['d2d4'], k: 1 })
  })

  it('cofa i przywraca ruchy wariantu, a potem cofa dalej po partii', () => {
    let m = zagraj(glowna, zagraj(glowna, { od: 1, wariant: [], k: 0 }, 'c7c5'), 'b1c3')
    expect(ruchyDo(glowna, m)).toEqual(['e2e4', 'c7c5', 'b1c3'])
    m = wstecz(wstecz(m))
    expect(ruchyDo(glowna, m)).toEqual(['e2e4'])
    expect(ruchyDo(glowna, dalej(glowna, m))).toEqual(['e2e4', 'c7c5'])
    expect(wstecz(m)).toEqual(start)
    expect(wstecz(start)).toEqual(start)
  })

  it('z miejsca rozgałęzienia ruch z partii wraca na główną linię, a nowy ruch zastępuje wariant', () => {
    const m: Miejsce = { od: 1, wariant: ['c7c5'], k: 0 }
    expect(zagraj(glowna, m, 'e7e5')).toEqual({ od: 2, wariant: [], k: 0 })
    expect(zagraj(glowna, m, 'e7e6')).toEqual({ od: 1, wariant: ['e7e6'], k: 1 })
    expect(dalej(glowna, { od: 3, wariant: [], k: 0 }).od).toBe(3)
  })
})

describe('liczby w analizie', () => {
  const oceny: Oceny = [o('ksiazkowy'), o('ksiazkowy'), o('grubyBlad', 0.4), o('najlepszy'), o('dobry', 0.04), o('swietny')]

  it('liczy obie strony osobno', () => {
    const f = fazy(['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1b5', 'a7a6'])
    expect(f).toEqual(Array(6).fill('debiut'))
    const w = bilans(oceny, f, 'w'), b = bilans(oceny, f, 'b')
    expect(w.liczby).toEqual({ ksiazkowy: 1, grubyBlad: 1, dobry: 1 })
    expect(b.liczby).toEqual({ ksiazkowy: 1, najlepszy: 1, swietny: 1 })
    expect(b.dokladnosc).toBeCloseTo(100, 0)
    expect(w.dokladnosc!).toBeLessThan(75)
  })

  it('zdanie o partii nie przemilcza cofniętych błędów', () => {
    const czysta: Oceny = [o('ksiazkowy'), o('ksiazkowy')]
    expect(zdanieOPartii(czysta, 'w', '0-1')).toContain('żadnego błędu')
    expect(zdanieOPartii(czysta, 'w', '0-1', 3)).toContain('3 słabe ruchy cofnąłeś')
  })

  it('kluczowe ruchy to koniec teorii, świetne i błędy', () => {
    expect(kluczowe(oceny)).toEqual([1, 2, 5])
    expect(kluczowe(oceny, 'w')).toEqual([1, 2])
  })

  it('zdanie o partii opiera się na liczbach', () => {
    expect(zdanieOPartii(oceny, 'w', '0-1')).toBe('Przegrana. 1 duży błąd. Najwięcej kosztował ruch 2., gruby błąd.')
    expect(zdanieOPartii(oceny, 'b', '0-1')).toBe('Wygrana. Grałeś równo: żadnego błędu ani grubego błędu.')
    expect(zdanieOPartii([], 'w', null)).toMatch(/Zagraj kilka/)
  })

  it('wykres i zapisy', () => {
    expect(wykres([o('dobry'), undefined])).toEqual([expect.any(Number), 0.5, null])
    expect([napisWyniku({ cp: 35 }), napisWyniku({ cp: -120 }), napisWyniku({ mate: -3 })]).toEqual(['+0.35', '−1.20', '−M3'])
    const g = new Chess()
    g.move('e4')
    expect(liniaSan(g.fen(), ['e7e5', 'g1f3', 'b8c6'])).toBe('1...e5 2.Nf3 Nc6')
  })

  it('cofnięcie ruchu usuwa zapisaną analizę, a motyw spoza listy wraca do domyślnego', () => {
    expect(cofnijDoGracza({ ...partia('e2e4 e7e5'), analiza: { 1: o('dobry') } }).analiza).toBeUndefined()
    expect(wczytajOpcje({ getItem: () => '{"motyw":"zloty"}', setItem: () => {} }).motyw).toBe('ciemny')
  })
})

describe('analiza partii silnikiem', () => {
  let sf: ReturnType<typeof silnikNode>
  beforeAll(() => { sf = silnikNode() })
  afterAll(() => sf.zamknij())

  it('dolicza tylko brakujące oceny i znajduje mata głupca', async () => {
    const p = { ...partia('f2f3 e7e5 g2g4 d8h4'), analiza: { 0: o('dobry') } }
    const nowe: Record<number, Ocena> = {}
    await ocenBrakujace(sf, ksiazka(), p, (i, x) => { nowe[i] = x; return true })
    expect(Object.keys(nowe)).toEqual(['1', '2', '3'])
    const wszystkie = znaneOceny({ ...p, analiza: { ...p.analiza, ...nowe } })
    expect(wszystkie[2]!.etykieta).toMatch(/Blad|przeoczenie/)
    expect(wszystkie[3]!.dlaBialych).toEqual({ mate: -1 })
  }, 120_000)
})
