import { Chess } from 'chess.js'
import { afterAll, describe, expect, it } from 'vitest'
import { dopiszKoncowke, KONCOWKI, rozstrzygnij, RUCHY_OBRONY, wybierzKoncowke } from '../src/logika/koncowki'
import { naCp } from '../src/logika/ocena'
import { silnikNode } from './silnikNode'

const k = (id: string) => KONCOWKI.find((x) => x.id === id)!

describe('pozycje sprawdzone Stockfishem', () => {
  const sf = silnikNode()
  afterAll(() => sf.zamknij())
  it.each(KONCOWKI)('$id: cel „$cel” jest osiągalny', async ({ fen, cel }) => {
    const [l] = await sf.analizuj({ start: fen, ruchy: [] }, { wezly: 2_000_000, warianty: 1 })
    const cp = naCp(l) // z perspektywy gracza, bo jego ruch
    if (cel === 'utrzymaj') expect(Math.abs(cp)).toBeLessThanOrEqual(60)
    else expect(cp).toBeGreaterThanOrEqual(300)
  }, 60_000)
})

describe('wybór i wynik', () => {
  it('najpierw nie grane, potem nieudane, potem najdawniej grana', () => {
    expect(wybierzKoncowke().id).toBe('skoczek-1')
    let w = dopiszKoncowke({}, 'skoczek-1', true, new Date('2026-01-01'))
    expect(wybierzKoncowke(w).id).toBe(KONCOWKI[1].id)
    for (const x of KONCOWKI.slice(1)) w = dopiszKoncowke(w, x.id, x.id !== 'philidor', new Date('2026-01-02'))
    expect(wybierzKoncowke(w).id).toBe('philidor')
    w = dopiszKoncowke(w, 'philidor', true, new Date('2026-01-03'))
    expect(wybierzKoncowke(w).id).toBe('skoczek-1')
  })
  it('obrona liczy się po 20 ruchach', () => {
    const g = new Chess(k('skoczek-1').fen)
    expect(rozstrzygnij(k('skoczek-1'), g, 'w', RUCHY_OBRONY - 1, -500, false, 0)).toBeNull()
    expect(rozstrzygnij(k('skoczek-1'), g, 'w', RUCHY_OBRONY, -50, false, 0)!.udana).toBe(true)
    expect(rozstrzygnij(k('skoczek-1'), g, 'w', RUCHY_OBRONY, -300, false, 0)!.udana).toBe(false)
  })
  it('mat, pat i awans', () => {
    const mat = new Chess('7k/6Q1/6K1/8/8/8/8/8 b - - 0 1')
    expect(rozstrzygnij(k('mat-hetmanem'), mat, 'w', 8, 0, false, 0)!.udana).toBe(true)
    const pat = new Chess('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1')
    expect(rozstrzygnij(k('mat-hetmanem'), pat, 'w', 8, 0, false, 0)!.udana).toBe(false)
    const hetman = new Chess('4Q3/8/8/8/8/2k5/8/4K3 b - - 0 1')
    expect(rozstrzygnij(k('opozycja'), hetman, 'w', 6, 900, true, 500)!.udana).toBe(true)
    expect(rozstrzygnij(k('opozycja'), hetman, 'w', 6, 0, true, 500)).toBeNull()
  })
})
