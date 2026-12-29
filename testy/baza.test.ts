import { readFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { szacujElo, szacujZPartii, zsumuj } from '../src/logika/elo'
import { ilePartii, jakoLekcja, napisOceny, numerowane, stronaLinii, szukaj, type Linia } from '../src/logika/baza'
import { opisRuchu } from '../src/logika/opis'
import type { Partia } from '../src/logika/partia'
import { uzupelnijPartie, wczytajPartie } from '../src/logika/zapis'

const { linie } = JSON.parse(readFileSync('public/linie.json', 'utf8')) as { linie: Linia[] }

const opis = (ruchy: string) => {
  const gra = new Chess()
  const l = ruchy.split(' ')
  l.slice(0, -1).forEach((s) => gra.move(s))
  return opisRuchu(gra.fen(), l.at(-1)!)
}

describe('baza debiutów', () => {
  it('każda linia jest legalna, a każdy ruch ma opis', () => {
    expect(linie.length).toBeGreaterThan(3500)
    // linie mają wspólne początki, więc każdy ruch sprawdzamy raz
    const fen = new Map([['', new Chess().fen()]])
    for (const l of linie) {
      const ruchy = l.ruchy.split(' ')
      for (const [i, san] of ruchy.entries()) {
        const przed = ruchy.slice(0, i).join(' ')
        const po = ruchy.slice(0, i + 1).join(' ')
        if (fen.has(po)) continue
        const gra = new Chess(fen.get(przed))
        expect(opisRuchu(gra.fen(), san).length).toBeGreaterThan(8)
        expect(gra.move(san).san).toBe(san)
        fen.set(po, gra.fen())
      }
    }
  }, 180_000)

  it('oceny silnika są kompletne i sensowne', () => {
    const o = (ruchy: string) => linie.find((l) => l.ruchy === ruchy)!.ocena as number
    expect(linie.every((l) => l.ocena !== undefined)).toBe(true)
    // znane przypadki: słaby gambit czarnych i zwykły debiut
    expect(o('e4 e5 Nf3 Nf6 Nxe5 Nc6')).toBeGreaterThan(100)
    expect(o('d4 e5')).toBeGreaterThan(60)
    expect(Math.abs(o('e4 e5 Nf3 Nc6 Bb5'))).toBeLessThan(60)
  })

  it('szuka po polsku, bez ogonków, po kodzie i po ruchach', () => {
    const pierwszy = (z: string) => szukaj(linie, z, 'wszystkie')[0]
    expect(pierwszy('gambit królewski').nazwa).toMatch(/^King's Gambit/)
    expect(pierwszy('gambit krolewski').nazwa).toMatch(/^King's Gambit/)
    expect(pierwszy('najdorf').nazwa).toMatch(/Najdorf/)
    expect(szukaj(linie, 'C50', 'wszystkie').every((l) => l.eco === 'C50')).toBe(true)
    expect(szukaj(linie, '1. e4 e5 2. Nf3', 'wszystkie').every((l) => l.ruchy.startsWith('e4 e5 Nf3'))).toBe(true)
    expect(szukaj(linie, 'xyzzy', 'wszystkie')).toEqual([])
  })

  it('filtruje i układa od najczęstszych', () => {
    const g = szukaj(linie, '', 'gambity')
    expect(g.length).toBeGreaterThan(500)
    expect(g.every((l) => /gambit/i.test(l.nazwa))).toBe(true)
    for (let i = 1; i < g.length; i++) expect(ilePartii(g[i])).toBeLessThanOrEqual(ilePartii(g[i - 1]))
    expect(szukaj(linie, '', 'inne').some((l) => /^(e4|d4)( |$)/.test(l.ruchy))).toBe(false)
  })

  it('zgaduje stronę i zapisuje ruchy oraz ocenę po ludzku', () => {
    const l = (nazwa: string): Linia => ({ eco: 'A00', nazwa, ruchy: 'e4' })
    expect(stronaLinii(l('Sicilian Defense: Najdorf Variation'))).toBe('b')
    expect(stronaLinii(l("Queen's Gambit Declined: Albin Countergambit"))).toBe('b')
    expect(stronaLinii(l("King's Gambit Accepted"))).toBe('w')
    expect(numerowane('e4 e5 Nf3')).toBe('1.e4 e5 2.Nf3')
    expect([napisOceny(43), napisOceny(-120), napisOceny('#-2')]).toEqual(['+0,4', '−1,2', 'mat w 2 dla czarnych'])
    expect(jakoLekcja(l('X'), 'b', ['Opis.']).wariant).toMatchObject({ id: 'baza:b:e4', ruchy: [['e4', 'Opis.']] })
  })
})

describe('opis ruchu', () => {
  it('mówi tylko o faktach z planszy', () => {
    expect(opis('e4 e5 Nf3')).toBe('Skoczek wychodzi do gry na f3. Atakuje pionka e5.')
    expect(opis('e4 e5 Nf3 Nc6')).toContain('Broni pionka e5')
    expect(opis('e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7')).toContain('Atakuje hetmana d8 i wieżę h8')
    expect(opis('d4 e5')).toContain('Pionka można teraz zbić')
    expect(opis('e4 e5 Qh5 Nc6 Bc4 Nf6 Qxf7#')).toBe('Hetman bije pionka na f7. Mat.')
    expect(opis('e4 d5 e5 f5 exf6')).toContain('w przelocie')
    expect(opis('e4 e5 Nf3 Nc6 Bc4 Bc5 O-O')).toContain('roszada')
  })
})

describe('poziom z wielu partii', () => {
  // ruchy, które pasują najlepiej do 1300
  const log = Array.from({ length: 30 }, () => [-2.2, -2.05, -2, -2.05, -2.2, -2.4])
  it('jedna partia daje to samo co szacunek partii, a więcej partii zawęża zakres', () => {
    const jedna = szacujElo(log)!
    expect(szacujZPartii([zsumuj(log)])).toEqual(jedna)
    const wiele = szacujZPartii(Array.from({ length: 10 }, () => zsumuj(log)))!
    expect(wiele.do - wiele.od).toBeLessThan((jedna.do - jedna.od) * 0.8)
    expect(Math.abs(wiele.elo - 1300)).toBeLessThan(120)
    expect(szacujZPartii([])).toBeNull()
  })
  it('dopisanie danych nie zmienia kolejności partii', () => {
    const dane = new Map<string, string>()
    const m = { getItem: (k: string) => dane.get(k) ?? null, setItem: (k: string, v: string) => void dane.set(k, v) }
    m.setItem('trener.partie', JSON.stringify([{ id: 'a' }, { id: 'b' }] as Partia[]))
    uzupelnijPartie(m, 'b', { slad: [1] })
    expect(wczytajPartie(m)).toEqual([{ id: 'a' }, { id: 'b', slad: [1] }])
  })
})
