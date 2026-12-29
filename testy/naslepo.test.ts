import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { KURSY } from '../src/dane/debiuty.ts'
import { jasne, poPolsku, pytaniePamieci, pytaniePola, skokSkoczka, slownie, zWpisu } from '../src/logika/naslepo.ts'

let ziarno = 5
const los = () => (ziarno = (ziarno * 48271) % 2147483647) / 2147483647

describe('pola', () => {
  it('kolor pola i skok skoczka', () => {
    expect([jasne('a1'), jasne('h1'), jasne('e4'), jasne('d4')]).toEqual([false, true, true, false])
    expect([skokSkoczka('f3', 'e5'), skokSkoczka('f3', 'g1'), skokSkoczka('f3', 'f5'), skokSkoczka('a1', 'c3')]).toEqual([true, true, false, false])
  })
  it('odpowiedź w pytaniu zgadza się z zasadami', () => {
    for (let i = 0; i < 200; i++) {
      const p = pytaniePola(i, los)
      const [a, b] = p.tresc.match(/[a-h][1-8]/g)!
      expect(p.dobra === 0).toBe(i % 2 === 0 ? jasne(a) : skokSkoczka(a, b))
    }
  })
})

describe('zapis ruchów', () => {
  const start = new Chess().fen()
  it('polski zapis, UCI i wielkość liter', () => {
    expect(zWpisu(start, 'Sf3')).toBe('g1f3')
    expect(zWpisu(start, 'sf3')).toBe('g1f3')
    expect(zWpisu(start, ' e4 ')).toBe('e2e4')
    expect(zWpisu(start, 'g1f3')).toBe('g1f3')
    expect(zWpisu(start, 'Nf3')).toBeNull()
    expect(zWpisu(start, 'e5')).toBeNull()
    expect(zWpisu(start, '')).toBeNull()
  })
  it('goniec i pionek b nie mylą się, roszada i promocja', () => {
    expect(zWpisu('r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 0 4', '0-0')).toBe('e1g1')
    expect(zWpisu('8/4P2k/8/8/8/8/8/4K3 w - - 0 1', 'e8')).toBe('e7e8q')
    expect(zWpisu('8/4P2k/8/8/8/8/8/4K3 w - - 0 1', 'e8S')).toBe('e7e8n')
    // bxc4 pionkiem i Gxc4 gońcem w jednej pozycji
    const obie = '4k3/8/8/8/2p5/1P6/4B3/4K3 w - - 0 1'
    expect(zWpisu(obie, 'bxc4')).toBe('b3c4')
    expect(zWpisu(obie, 'Gxc4')).toBe('e2c4')
  })
  it('słowa i polskie litery', () => {
    const gra = new Chess()
    expect(slownie(gra.move('Nf3'))).toBe('skoczek z g1 na f3')
    expect(poPolsku('Qxd8+')).toBe('Hxd8+')
  })
})

describe('pamięć ruchów', () => {
  it('pytanie o figurę z każdego wariantu kursów wskazuje pole, na którym ona stoi', () => {
    for (const w of KURSY.flatMap((k) => k.warianty)) {
      const linia = w.ruchy.map((r) => r[0])
      for (const ile of [4, 6, 8]) {
        const p = pytaniePamieci(linia, ile, los)
        const gra = new Chess()
        p.ruchy.forEach((r) => gra.move(r))
        expect(gra.get(p.pole), `${w.id} ${ile}`).toBeTruthy()
        expect(p.figura).toMatch(/ z [a-h][1-8]$/)
      }
    }
  })
})
