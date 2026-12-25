import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { czasMyslenia, stylCzasu, wahanie } from '../src/logika/myslenie'
import { cofnijRuch, dodajRuch, doPgn, tyknij, wynikPartii, type Partia } from '../src/logika/partia'
import { celRoszady } from '../src/logika/szachy'
import { napisCzasu, nowyZegar } from '../src/logika/zegar'

const nowa = (minuty = 3, dodatek = 2): Partia =>
  ({ id: '1', data: '2026-12-22T10:00:00Z', kolorGracza: 'w', eloBota: 1450, ruchy: [], zegar: nowyZegar(minuty, dodatek) })

describe('zegar', () => {
  it('przyjmuje 1-20 minut i dodatek, resztę przycina', () => {
    expect(nowyZegar(7, 13)).toEqual({ minuty: 7, dodatek: 13, w: 420_000, b: 420_000 })
    expect(nowyZegar(0, -5)).toMatchObject({ minuty: 1, dodatek: 0 })
    expect(nowyZegar(99, 999)).toMatchObject({ minuty: 20, dodatek: 60 })
    expect(nowyZegar(NaN, NaN)).toMatchObject({ minuty: 1, dodatek: 0 })
  })
  it('dodatek po ruchu, a po cofnięciu oddany; zużyty czas nie wraca', () => {
    let p = tyknij(nowa(), 'w', 5000)
    p = dodajRuch(p, 'e2e4')
    expect(p.zegar!.w).toBe(177_000)
    expect(cofnijRuch(p).zegar!.w).toBe(175_000)
    expect(cofnijRuch(p).zegar!.b).toBe(180_000)
  })
  it('koniec czasu przegrywa', () => {
    const p = tyknij(dodajRuch(nowa(1, 0), 'e2e4'), 'b', 61_000)
    expect(p.zegar!.b).toBe(0)
    expect(wynikPartii(p)).toEqual({ wynik: '1-0', powod: 'czas' })
    expect(doPgn(p)).toContain('[TimeControl "60+0"]')
  })
  it('napis', () => {
    expect([napisCzasu(600_000), napisCzasu(59_001), napisCzasu(9_450), napisCzasu(0)]).toEqual(['10:00', '1:00', '0:09.4', '0:00.0'])
  })
})

describe('myślenie bota', () => {
  const roz = (...p: number[]) => p.map((x) => ({ uci: '', san: '', p: x }))
  const pewny = roz(0.96, 0.02, 0.02)
  const trudny = roz(0.2, 0.2, 0.2, 0.2, 0.2)
  const czas = (rozklad: ReturnType<typeof roz>, pozostalo: number | null, polruch = 30) =>
    czasMyslenia({ rozklad, pozostalo, polruch, dodatek: 0, start: 600_000 }, () => 0.4)

  it('dłużej, gdy jest nad czym się zastanawiać', () => {
    expect(wahanie(pewny)).toBeLessThan(0.3)
    expect(wahanie(trudny)).toBeCloseTo(1)
    expect(czas(trudny, 600_000)).toBeGreaterThan(3 * czas(pewny, 600_000))
  })
  it('szybciej w debiucie i przy małej ilości czasu', () => {
    expect(czas(trudny, 600_000, 2)).toBeLessThan(czas(trudny, 600_000))
    expect(czas(trudny, 20_000)).toBeLessThanOrEqual(2000)
    expect(czas(trudny, 1_000)).toBeLessThan(czas(trudny, 600_000))
  })
  it('nie rusza szybciej niż człowiek, nawet gdy kończy mu się czas', () => {
    expect(czas(trudny, 100)).toBeGreaterThanOrEqual(300)
    expect(czasMyslenia({ rozklad: roz(1), pozostalo: 50, polruch: 90, dodatek: 0, start: 60_000 }, () => 0)).toBeGreaterThanOrEqual(300)
  })
  it('w 1+0 rzadko spada przed 30. ruchem, a w długiej końcówce spada', () => {
    let z = 1
    const los = () => (z = (z * 48271) % 2147483647) / 2147483647
    const ruchow: number[] = []
    for (let g = 0; g < 300; g++) {
      let c = 60_000, n = 0
      while (c > 0 && n < 100) c -= czasMyslenia({ rozklad: n % 2 ? trudny : pewny, polruch: 2 * n++, pozostalo: c, dodatek: 0, start: 60_000, styl: stylCzasu(`g${g}`) }, los)
      ruchow.push(n)
    }
    expect(ruchow.filter((n) => n <= 30).length / 300).toBeLessThan(0.1)
    expect(ruchow.filter((n) => n < 100).length / 300).toBeGreaterThan(0.9)
  })
  it('bez zegara nie dłużej niż 4 s', () => {
    expect(czasMyslenia({ rozklad: trudny, pozostalo: null, polruch: 30, dodatek: 0 }, () => 1)).toBeLessThanOrEqual(4000)
  })
})

describe('roszada przez króla i wieżę', () => {
  const gra = new Chess('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1')
  it('wskazuje pole króla po roszadzie', () => {
    expect(celRoszady(gra, 'e1', 'h1')).toBe('g1')
    expect(celRoszady(gra, 'e1', 'a1')).toBe('c1')
    expect(celRoszady(new Chess('r3k2r/8/8/8/8/8/8/R3K2R b KQkq - 0 1'), 'e8', 'h8')).toBe('g8')
  })
  it('innych ruchów nie zmienia', () => {
    expect(celRoszady(gra, 'e1', 'e2')).toBe('e2')
    expect(celRoszady(gra, 'a1', 'h1')).toBe('h1')
    expect(celRoszady(gra, 'e1', 'h8')).toBe('h8')
  })
})
