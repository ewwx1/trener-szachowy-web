import { describe, expect, it } from 'vitest'
import { pobierzPartie, zGry, type GraChessCom } from '../src/logika/chessCom'
import { bezOceny, wynikPartii } from '../src/logika/partia'
import { dodajPartie, wczytajPartie, type Magazyn } from '../src/logika/zapis'

const gra = (co: Partial<GraChessCom> = {}): GraChessCom => ({
  url: 'https://www.chess.com/game/live/111', rules: 'chess', time_class: 'rapid', end_time: 1_700_000_000,
  pgn: '[Result "0-1"]\n\n1. e4 {[%clk 0:09:59]} 1... e5 {[%clk 0:09:58]} 2. Nf3 Nc6 0-1',
  white: { username: 'Ja', rating: 1000, result: 'resigned' },
  black: { username: 'rywal', rating: 1100, result: 'win' },
  ...co,
})

const magazyn = (): Magazyn => {
  const d = new Map<string, string>()
  return { getItem: (k) => d.get(k) ?? null, setItem: (k, v) => void d.set(k, v) }
}

describe('import z chess.com', () => {
  it('bierze ruchy, kolor, przeciwnika i wynik z zapisu; poddanie nie wynika z planszy', () => {
    const p = zGry(gra(), 'ja')!
    expect(p.ruchy.map((r) => r.uci)).toEqual(['e2e4', 'e7e5', 'g1f3', 'b8c6'])
    expect(p.kolorGracza).toBe('w')
    expect(p.chessCom).toEqual({ przeciwnik: 'rywal', ranking: 1100, tempo: 'rapid', mojRanking: 1000, wynik: '0-1', powod: 'poddanie' })
    expect(wynikPartii(p)).toEqual({ wynik: '0-1', powod: 'poddanie' })
    expect(bezOceny(p)).toBe(2)
  })

  it('pomija bullet, inne warianty, inną pozycję startową i cudze partie', () => {
    for (const co of [{ time_class: 'bullet' }, { rules: 'chess960' }, { initial_setup: '4k3/8/8/8/8/8/8/4K3 w - - 0 1' }, { pgn: undefined }, { white: { username: 'Ja', rating: 1000, result: 'aborted' } }])
      expect(zGry(gra(co), 'ja')).toBeNull()
    expect(zGry(gra(), 'ktos')).toBeNull()
  })

  it('bierze najnowsze partie od najnowszego miesiąca i nie dodaje dwa razy', async () => {
    const miesiac = (od: number) => Array.from({ length: 8 }, (_, i) => gra({ url: `https://www.chess.com/game/live/${od + i}`, end_time: od + i }))
    const odp: Record<string, unknown> = {
      'https://api.chess.com/pub/player/ja/games/archives': { archives: ['m1', 'm2'] },
      m1: { games: miesiac(100) }, m2: { games: miesiac(200) },
    }
    const partie = await pobierzPartie(' Ja ', (async (a: string) => new Response(JSON.stringify(odp[a]))) as typeof fetch)
    expect(partie.map((p) => p.id.split('-').at(-1))).toEqual(['207', '206', '205', '204', '203', '202', '201', '200', '107', '106'])
    const m = magazyn()
    expect(dodajPartie(m, partie)).toBe(10)
    expect(dodajPartie(m, partie)).toBe(0)
    expect(wczytajPartie(m).map((p) => p.id)).toEqual(partie.map((p) => p.id))
  })

  it('mówi po polsku, że nie ma takiego nicku', async () => {
    await expect(pobierzPartie('nikt', (async () => new Response('', { status: 404 })) as typeof fetch)).rejects.toThrow('nie zna takiego nicku')
    await expect(pobierzPartie('a/b')).rejects.toThrow('Nick może')
  })
})
