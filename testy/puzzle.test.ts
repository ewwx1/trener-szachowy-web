import { describe, expect, it } from 'vitest'
import { zapiszWynik } from '../src/logika/powtorki'
import { koniecPuzzla, przewaga, zaliczony } from '../src/logika/puzzle'
import { doCwiczen, kolejka, zapiszBledy, type Blad, type Magazyn } from '../src/logika/zapis'

const magazyn = (): Magazyn => {
  const d = new Map<string, string>()
  return { getItem: (k) => d.get(k) ?? null, setItem: (k, v) => void d.set(k, v) }
}
const blad = (id: string) => ({ id }) as Blad

describe('mini puzzle', () => {
  it('przyjmuje ruch prawie tak dobry jak najlepszy, odrzuca słabszy', () => {
    expect(zaliczony({ etykieta: 'dobry', strata: 0.04 })).toBe(true)
    expect(zaliczony({ etykieta: 'ksiazkowy', strata: 0.05 })).toBe(false)
    expect(zaliczony({ etykieta: 'niedokladnosc', strata: 0.06 })).toBe(false)
  })

  it('trwa 5 ruchów gracza albo do końca partii', () => {
    expect(koniecPuzzla(4, false)).toBe(false)
    expect(koniecPuzzla(5, false)).toBe(true)
    expect(koniecPuzzla(1, true)).toBe(true)
  })

  it('pokazuje ocenę z perspektywy gracza', () => {
    expect(przewaga({ cp: -320 }, 'b')).toBe('+3,2')
    expect(przewaga({ mate: -2 }, 'b')).toBe('mat w 2')
    expect(przewaga({ cp: -50 }, 'w')).toBe('-0,5')
  })

  it('daje puzzle także wtedy, gdy nic nie jest zaległe', () => {
    const m = magazyn()
    expect(doCwiczen(m)).toEqual([])
    zapiszBledy(m, [blad('a'), blad('b')])
    zapiszWynik(m, 'b', true, new Date())
    expect(doCwiczen(m).map((b) => b.id)).toEqual(['a'])
    zapiszWynik(m, 'a', true, new Date(Date.now() + 60_000))
    expect(kolejka(m)).toEqual([])
    expect(doCwiczen(m).map((b) => b.id)).toEqual(['b', 'a'])
  })
})
