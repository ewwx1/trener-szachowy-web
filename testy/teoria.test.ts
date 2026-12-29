import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { KURSY } from '../src/dane/debiuty'
import type { Linia } from '../src/logika/baza'
import { dodajRuch, type Partia } from '../src/logika/partia'
import { doPowtorki, karty, zapiszWynik } from '../src/logika/powtorki'
import type { Ocena } from '../src/logika/sedzia'
import { dodajDoPowtorek, sprawdzTeorie, uporzadkuj, zejscie } from '../src/logika/teoria'
import { usunBlad, wczytajBledy, wczytajPartie, zapiszBlad, zapiszPartie } from '../src/logika/zapis'
import { ksiazka, silnikNode } from './silnikNode'

const magazyn = (limit = Infinity) => {
  const d = new Map<string, string>()
  return { getItem: (k: string) => d.get(k) ?? null, setItem: (k: string, v: string) => { if (v.length > limit) throw new Error('QuotaExceeded'); d.set(k, v) } }
}
const ocena: Ocena = { etykieta: 'dobry', strata: 0.03, eNajlepszy: 0.5, eZagrany: 0.47, najlepszyRuch: 'f1c4', kara: null, dlaBialych: { cp: 0 } }
const partia = (ruchy: string, id = 'p1', kolorGracza: 'w' | 'b' = 'w'): Partia => {
  const p = ruchy.split(' ').reduce((x, u) => dodajRuch(x, u), { id, data: '2026-12-22', kolorGracza, eloBota: 1450, ruchy: [] } as Partia)
  return { ...p, ruchy: p.ruchy.map((r, i) => ((i % 2 === 0) === (kolorGracza === 'w') ? { ...r, ocena } : r)) }
}
const linie = (JSON.parse(readFileSync('public/linie.json', 'utf8')) as { linie: Linia[] }).linie

describe('zejście z teorii', () => {
  let sf: ReturnType<typeof silnikNode>
  beforeAll(() => { sf = silnikNode() })
  afterAll(() => sf.zamknij())
  const sprawdz = (p: Partia) => sprawdzTeorie(sf, ksiazka(), linie, KURSY, p)

  it('znajduje pierwszy ruch poza książką, także po przestawieniu ruchów', () => {
    expect(zejscie(ksiazka(), ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'h1g1']).nr).toBe(4)
    expect(zejscie(ksiazka(), ['g1f3', 'b8c6', 'e2e4', 'e7e5', 'h1g1']).nr).toBe(4)
  })

  it('własne zejście: poleca ruchy, najpierw z kursu, i dodaje kartę', async () => {
    const p = partia('e2e4 e7e5 g1f3 b8c6 h1g1 g8f6')
    const t = await sprawdz(p)
    expect(t).toMatchObject({ kto: 'gracz', nr: 4 })
    expect(t.ruchy.length).toBeGreaterThan(0)
    expect(t.ruchy[0].kurs).toBeTruthy()
    expect(t.ruchy[0].dlaczego.length).toBeGreaterThan(5)
    const m = magazyn()
    const id = dodajDoPowtorek(m, p, t)!
    expect(wczytajBledy(m)).toHaveLength(1)
    // ta sama partia drugi raz nic nie zmienia, nowa partia z tym samym zejściem przywraca kartę
    zapiszWynik(m, id, true)
    dodajDoPowtorek(m, p, t)
    const potem = new Date(Date.now() + 5 * 60_000)
    expect(doPowtorki(karty(m)[id], potem)).toBe(false)
    dodajDoPowtorek(m, { ...p, id: 'p2' }, t)
    expect(wczytajBledy(m)).toHaveLength(1)
    expect(karty(m)[id].reps).toBe(2)
    usunBlad(m, id)
    expect(wczytajBledy(m)).toEqual([])
  }, 60_000)

  it('zejście rywala i koniec bazy nie tworzą kart', async () => {
    const p = partia('e2e4 e7e5 g1f3 b8c6 h1g1 g8f6', 'x', 'b')
    const t = await sprawdz(p)
    expect(t).toMatchObject({ kto: 'rywal', nr: 4 })
    expect(dodajDoPowtorek(magazyn(), p, t)).toBeNull()
    expect(await sprawdz(partia('e2e4 e7e5'))).toMatchObject({ kto: 'koniec', nr: 2 })
  }, 60_000)

  it('ruch zapisany już jako błąd dostaje teorię zamiast drugiej karty', async () => {
    const p = partia('e2e4 e7e5 g1f3 b8c6 h1g1 g8f6')
    const t = await sprawdz(p)
    const m = magazyn()
    zapiszBlad(m, { id: 'b', partiaId: 'p1', data: '', fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3', uci: 'h1g1', san: 'Rg1', najlepszyRuch: 'f1c4', kara: null, etykieta: 'blad', strata: 0.15 })
    expect(dodajDoPowtorek(m, p, t)).toBe('b')
    expect(wczytajBledy(m)).toHaveLength(1)
    expect(wczytajBledy(m)[0].teoria?.ruchy).toEqual(t.ruchy)
  }, 60_000)

  it('bez kursu decyduje popularność', () => {
    const { kontynuacje } = zejscie(ksiazka(), [])
    expect(['e4', 'd4']).toContain(uporzadkuj([], kontynuacje, 'w', linie, [])[0].san)
  })
})

it('pełna pamięć: starsze partie tracą oceny, ale nie ruchy', () => {
  const m = magazyn(12_000)
  for (let i = 0; i < 40; i++) zapiszPartie(m, partia('e2e4 e7e5 g1f3 b8c6 f1b5 a7a6', `g${i}`))
  const p = wczytajPartie(m)
  expect(p).toHaveLength(40)
  expect(p[0].ruchy[0].ocena).toBeTruthy()
  expect(p.at(-1)!.ruchy).toHaveLength(6)
  expect(p.at(-1)!.ruchy[0].ocena).toBeUndefined()
})
