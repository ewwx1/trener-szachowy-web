import { readFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { cofnijDoGracza, dodajRuch, moznaCofnac, tyknij, wynikPartii, zChessCom, szacunekChessCom, type Partia } from '../src/logika/partia'
import { kopia, przywroc, seria, zaliczDzien } from '../src/logika/postep'
import { doPowtorki, karty, zapiszWynik } from '../src/logika/powtorki'
import { wykonaj } from '../src/logika/szachy'
import { dobryRuch, nowyRanking, nowyStan, poZadaniu, przedzial, wybierz, type Zadanie } from '../src/logika/zadania'
import { nowyZegar } from '../src/logika/zegar'

const magazyn = () => {
  const d = new Map<string, string>()
  return { getItem: (k: string) => d.get(k) ?? null, setItem: (k: string, v: string) => void d.set(k, v) }
}
const partia = (kolor: 'w' | 'b', ...ruchy: string[]) =>
  ruchy.reduce((p, u) => dodajRuch(p, u), { id: '1', data: '2026-12-22', kolorGracza: kolor, eloBota: 1450, ruchy: [], zegar: nowyZegar(1, 0) } as Partia)

describe('cofanie w dowolnym momencie', () => {
  it('cofa mój ruch razem z odpowiedzią bota', () => {
    expect(cofnijDoGracza(partia('w', 'e2e4', 'e7e5', 'g1f3', 'b8c6')).ruchy).toHaveLength(2)
    expect(cofnijDoGracza(partia('w', 'e2e4', 'e7e5', 'g1f3')).ruchy).toHaveLength(2)
    expect(cofnijDoGracza(partia('b', 'e2e4', 'e7e5', 'g1f3')).ruchy).toHaveLength(1)
  })
  it('czarnymi przed pierwszym ruchem nie ma czego cofać', () => {
    expect(moznaCofnac(partia('b', 'e2e4'))).toBe(false)
  })
  it('działa po macie i po przegranej na czas', () => {
    const mat = partia('w', 'f2f3', 'e7e5', 'g2g4', 'd8h4')
    expect(wynikPartii(cofnijDoGracza(mat))).toBeNull()
    const czas = tyknij(partia('w', 'e2e4', 'e7e5'), 'w', 100_000)
    const po = cofnijDoGracza(czas)
    expect(wynikPartii(po)).toBeNull()
    expect(po.zegar!.w).toBeGreaterThanOrEqual(30_000)
    expect(wynikPartii(cofnijDoGracza({ ...partia('w', 'e2e4'), poddana: true }))).toBeNull()
  })
})

describe('siła bota w skali chess.com', () => {
  it('przelicza w obie strony', () => {
    for (const c of [400, 1000, 1700]) expect(szacunekChessCom(zChessCom(c))).toBe(c)
  })
})

describe('zadania', () => {
  const indeks = JSON.parse(readFileSync('public/zadania/indeks.json', 'utf8'))
  const przedzialy = Object.keys(indeks).map(Number)
  const wczytaj = (k: number): Zadanie[] => JSON.parse(readFileSync(`public/zadania/${k}.json`, 'utf8'))

  it('rozwiązania z próbki są legalne', () => {
    for (const k of przedzialy) {
      for (const [fen, ruchy] of wczytaj(k).filter((_, i) => i % 100 === 0)) {
        const gra = new Chess(fen)
        for (const u of ruchy.split(' ')) wykonaj(gra, u)
      }
    }
  })
  it('inny mat też jest dobry, a inny ruch nie', () => {
    const fen = '6k1/5ppp/8/8/8/8/5PPP/QR4K1 w - - 0 1'
    expect(dobryRuch(fen, 'b1b8', 'a1a8')).toBe(true)
    expect(dobryRuch(fen, 'b1b8', 'g1f1')).toBe(false)
  })
  it('ranking rośnie po trafieniu i spada po pudle', () => {
    const s = { rating: 1500, rd: 200, zmiennosc: 0.06 }
    expect(nowyRanking(s, 1400, true).rating).toBeGreaterThan(1500)
    expect(nowyRanking(s, 1400, false).rating).toBeLessThan(1500)
  })
  it('po 100 zadaniach symulowany gracz trafia ok. 70-80%', () => {
    let z = 7
    const los = () => (z = (z * 48271) % 2147483647) / 2147483647
    let udane = 0
    let n = 0
    for (let gracz = 0; gracz < 20; gracz++) {
      const sila = 900 + gracz * 60
      let s = nowyStan()
      for (let i = 0; i < 150; i++) {
        const zad = wybierz(wczytaj(przedzial(s.rating, przedzialy)), s, los)
        const ok = los() < 1 / (1 + 10 ** ((zad[2] - sila) / 400))
        s = poZadaniu(s, zad, ok)
        if (i >= 50) { n++; udane += ok ? 1 : 0 }
      }
    }
    expect(udane / n).toBeGreaterThan(0.7)
    expect(udane / n).toBeLessThan(0.8)
  })
})

describe('powtórki i postępy', () => {
  it('nieudane wraca szybciej niż udane', () => {
    const m = magazyn()
    const teraz = new Date('2026-12-22T10:00:00Z')
    const dobra = zapiszWynik(m, 'a', true, teraz)
    const zla = zapiszWynik(m, 'b', false, teraz)
    expect(zla.due.getTime()).toBeLessThan(dobra.due.getTime())
    expect(doPowtorki(karty(m).b, new Date('2026-12-23T10:00:00Z'))).toBe(true)
  })
  it('seria dni', () => {
    const m = magazyn()
    zaliczDzien(m, new Date(2026, 11, 20))
    zaliczDzien(m, new Date(2026, 11, 21))
    expect(seria(m, new Date(2026, 11, 22))).toBe(2)
    expect(seria(m, new Date(2026, 11, 24))).toBe(0)
  })
  it('kopia postępów wraca w całości, obcy plik jest odrzucany', () => {
    const a = magazyn()
    zapiszWynik(a, 'x', true)
    const b = magazyn()
    przywroc(b, kopia(a))
    expect(Object.keys(karty(b))).toEqual(['x'])
    expect(() => przywroc(b, '{"a":1}')).toThrow()
  })
})
