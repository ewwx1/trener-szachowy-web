import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { dzwiekRuchu } from '../src/logika/dzwiek'
import { SIATKA_ELO, szacujElo } from '../src/logika/elo'
import { czasMyslenia, MAKS_CZEKANIE } from '../src/logika/myslenie'
import type { Etykieta } from '../src/logika/ocena'
import { DOMYSLNE, wczytajOpcje, zapiszOpcje } from '../src/logika/opcje'
import { cofnijDoGracza, dodajRuch, type Partia } from '../src/logika/partia'
import { decyzje, dokladnoscRuchu, podsumuj } from '../src/logika/podsumowanie'
import { celePremove, legalny, poPremove, uciPremove } from '../src/logika/premove'
import type { Ocena } from '../src/logika/sedzia'

const START = new Chess().fen()
const PO_E4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'

describe('premove', () => {
  it('figura chodzi po swojemu, nawet gdy coś ją zasłania', () => {
    expect(celePremove(PO_E4, 'f1')).toContain('b5')
    expect(celePremove(PO_E4, 'd1')).toContain('d8')
    expect(celePremove(PO_E4, 'g1').sort()).toEqual(['e2', 'f3', 'h3'])
    expect(uciPremove(PO_E4, 'g1', 'g3')).toBeNull()
  })
  it('pion: do przodu, o dwa pola i na skos', () => {
    expect(celePremove(PO_E4, 'd2').sort()).toEqual(['c3', 'd3', 'd4', 'e3'])
    expect(celePremove(PO_E4, 'e4').sort()).toEqual(['d5', 'e5', 'f5'])
  })
  it('roszada także przez kliknięcie wieży, promocja na hetmana', () => {
    const r = 'r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 0 1'
    expect(uciPremove(r, 'e1', 'h1')).toBe('e1g1')
    expect(uciPremove(r, 'e1', 'a1')).toBe('e1c1')
    expect(poPremove(r, 'e1g1').split(' ')[0]).toBe('r3k2r/8/8/8/8/8/8/R4RK1')
    expect(uciPremove('4k3/P7/8/8/8/8/8/4K3 b - - 0 1', 'a7', 'a8')).toBe('a7a8q')
  })
  it('kilka z rzędu widać na planszy', () => {
    const po = ['g1f3', 'f3g5'].reduce(poPremove, PO_E4)
    expect(new Chess(po).get('g5')?.type).toBe('n')
    expect(uciPremove(po, 'g5', 'f7')).toBe('g5f7')
  })
  it('przed wykonaniem sprawdza legalność', () => {
    expect(legalny(START, 'e2e4')).toBe(true)
    expect(legalny(START, 'f1b5')).toBe(false)
  })
})

describe('dźwięki', () => {
  const po = (fen: string, u: string) => { const g = new Chess(fen); g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); return dzwiekRuchu(fen, g.fen(), u) }
  it('dobiera rodzaj do ruchu', () => {
    expect(po(START, 'e2e4')).toBe('ruch')
    expect(po('4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1', 'e4d5')).toBe('bicie')
    expect(po('4k3/8/8/8/8/8/8/R3K2R w KQ - 0 1', 'e1g1')).toBe('roszada')
    expect(po('4k3/8/8/8/8/8/8/R3K3 w - - 0 1', 'a1a8')).toBe('szach')
    expect(po('8/P3k3/8/8/8/8/8/4K3 w - - 0 1', 'a7a8q')).toBe('promocja')
  })
})

describe('czas czekania na bota', () => {
  const trudny = Array.from({ length: 8 }, () => ({ uci: '', san: '', p: 1 / 8 }))
  it('żadne tempo nie przekracza sufitu (8 s)', () => {
    for (const [tempo, sufit] of [['szybko', 1500], ['normalnie', 4000], ['ludzko', MAKS_CZEKANIE]] as const)
      for (const pozostalo of [null, 1_200_000])
        expect(czasMyslenia({ rozklad: trudny, polruch: 40, pozostalo, dodatek: 60, tempo }, () => 1)).toBeLessThanOrEqual(sufit)
  })
})

describe('ustawienia', () => {
  it('zapis, odczyt i uszkodzone dane', () => {
    const d = new Map<string, string>()
    const m = { getItem: (k: string) => d.get(k) ?? null, setItem: (k: string, v: string) => void d.set(k, v) }
    expect(wczytajOpcje(m)).toEqual(DOMYSLNE)
    zapiszOpcje(m, { ...DOMYSLNE, dzwieki: false, plansza: 'niebieska' })
    expect(wczytajOpcje(m)).toMatchObject({ dzwieki: false, plansza: 'niebieska' })
    d.set('trener.opcje', '{"dzwieki":"tak","plansza":"rozowa","glosnosc":20}')
    expect(wczytajOpcje(m)).toEqual({ ...DOMYSLNE, glosnosc: 20 })
  })
})

describe('podsumowanie partii', () => {
  const ocena = (etykieta: Etykieta, strata: number): Ocena =>
    ({ etykieta, strata, eNajlepszy: 0.5, eZagrany: 0.5 - strata, najlepszyRuch: 'd2d4', kara: null, dlaBialych: { cp: 0 } })
  const nowa: Partia = { id: '1', data: '2026-12-22', kolorGracza: 'w', eloBota: 1450, ruchy: [] }
  let p = dodajRuch(nowa, 'e2e4', ocena('najlepszy', 0))
  p = dodajRuch(p, 'e7e5')
  p = dodajRuch(p, 'd1h5', ocena('blad', 0.15))
  p = dodajRuch(p, 'b8c6')

  it('dokładność wg wzoru Lichess', () => {
    expect(dokladnoscRuchu(0)).toBe(100)
    expect(dokladnoscRuchu(0.1)).toBeCloseTo(64.6, 0)
    expect(dokladnoscRuchu(1)).toBe(0)
  })
  it('liczy tylko ruchy gracza i wskazuje lepsze', () => {
    const s = podsumuj(p)
    expect(s.ruchow).toBe(2)
    expect(s.liczby).toEqual({ najlepszy: 1, blad: 1 })
    expect(s.lepsze).toMatchObject([{ od: 2, san: 'Qh5', cofniety: false }])
  })
  it('cofnięty błąd zostaje w podsumowaniu i to on liczy się do Elo', () => {
    let q = cofnijDoGracza(p)
    q = dodajRuch(q, 'g1f3', ocena('ksiazkowy', 0))
    expect(podsumuj(q).lepsze).toMatchObject([{ od: 2, san: 'Qh5', cofniety: true }])
    expect(decyzje(q).map((d) => d.uci).sort()).toEqual(['d1h5', 'e2e4'])
  })
  it('cofnięty błąd obniża dokładność, ten sam liczony raz', () => {
    const poprawiona = dodajRuch(cofnijDoGracza(p), 'g1f3', ocena('ksiazkowy', 0))
    const srednia = (100 + 100 + dokladnoscRuchu(0.15)) / 3
    expect(podsumuj(poprawiona).dokladnosc).toBeCloseTo(srednia, 5)
    const dwaRazy = dodajRuch(cofnijDoGracza(dodajRuch(cofnijDoGracza(p), 'd1h5', ocena('blad', 0.15))), 'g1f3', ocena('ksiazkowy', 0))
    expect(podsumuj(dwaRazy).dokladnosc).toBeCloseTo(srednia, 5)
  })
  it('ruch po wskazówce nie liczy się do Elo', () => {
    const q: Partia = { ...p, ruchy: p.ruchy.map((r, i) => (i === 2 ? { ...r, wspomagany: true } : r)) }
    expect(decyzje(q).map((d) => d.uci)).toEqual(['e2e4'])
  })
})

describe('szacunek Elo', () => {
  // ruchy, które najczęściej gra człowiek o danym poziomie
  const pasuje = (elo: number) => Array.from({ length: 35 }, () => SIATKA_ELO.map((e) => -1.5 - ((e - elo) / 700) ** 2))
  it('trafia w poziom, do którego pasują ruchy', () => {
    for (const elo of [1000, 1450, 1900]) {
      const s = szacujElo(pasuje(elo))!
      expect(Math.abs(s.elo - elo)).toBeLessThan(200)
      expect(s.od).toBeLessThan(s.elo)
      expect(s.do).toBeGreaterThan(s.elo)
    }
  })
  it('nie zgaduje z krótkiej partii', () => {
    expect(szacujElo(pasuje(1450).slice(0, 9))).toBeNull()
  })
})
