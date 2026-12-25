import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { tokeny, wylosuj, odbijRuch } from '../src/silniki/maia-bot'
import { nazwaDebiutu, wKsiazce } from '../src/logika/ksiazka'
import { cofnijRuch, dodajRuch, doPgn, pozycja, wynikPartii, type Partia } from '../src/logika/partia'
import { koniec, odtworz } from '../src/logika/szachy'
import { karty } from '../src/logika/powtorki'
import { wczytajBledy, wczytajPartie, zapiszBlad, zapiszPartie, type Blad } from '../src/logika/zapis'
import { ksiazka } from './silnikNode'

const nowa = (): Partia => ({ id: '1', data: '2026-12-22T10:00:00Z', kolorGracza: 'w', eloBota: 1450, ruchy: [] })
const graj = (...u: string[]) => u.reduce((p, r) => dodajRuch(p, r), nowa())
const po = (fen: string, ...ruchy: string[]) => odtworz({ start: fen, ruchy })

describe('zasady', () => {
  it('mat', () => expect(wynikPartii(graj('f2f3', 'e7e5', 'g2g4', 'd8h4'))).toEqual({ wynik: '0-1', powod: 'mat' }))
  it('pat', () => expect(koniec(po('7k/8/6K1/8/8/8/8/5Q2 w - - 0 1', 'f1f7'))).toEqual({ wynik: '1/2-1/2', powod: 'pat' }))
  it('promocja, także w skoczka', () => {
    expect(po('8/P6k/8/8/8/8/7K/8 w - - 0 1', 'a7a8q').get('a8')).toEqual({ type: 'q', color: 'w' })
    expect(po('8/P6k/8/8/8/8/7K/8 w - - 0 1', 'a7a8n').get('a8')?.type).toBe('n')
  })
  it('roszada obu stron i obu kolorów', () => {
    const gra = po('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', 'e1g1', 'e8c8')
    expect([gra.get('f1')?.type, gra.get('g1')?.type, gra.get('d8')?.type, gra.get('c8')?.type]).toEqual(['r', 'k', 'r', 'k'])
  })
  it('bicie w przelocie', () => {
    const p = graj('e2e4', 'a7a6', 'e4e5', 'd7d5', 'e5d6')
    expect(p.ruchy.at(-1)!.san).toBe('exd6')
    expect(odtworz(pozycja(p)).get('d5')).toBeUndefined()
  })
  it('trzykrotne powtórzenie', () => {
    const w = ['g1f3', 'g8f6', 'f3g1', 'f6g8']
    expect(wynikPartii(graj(...w, ...w))?.powod).toBe('trzykrotne powtórzenie')
  })
})

describe('partia', () => {
  it('cofnięcie ruchu', () => expect(cofnijRuch(graj('e2e4')).ruchy).toHaveLength(0))
  it('PGN da się wczytać z powrotem i ma wynik', () => {
    const pgn = doPgn(graj('f2f3', 'e7e5', 'g2g4', 'd8h4'))
    expect(pgn).toContain('[Result "0-1"]')
    const gra = new Chess()
    gra.loadPgn(pgn)
    expect(gra.history()).toEqual(['f3', 'e5', 'g4', 'Qh4#'])
  })
  it('PGN ma komentarz z oceną', () => {
    const ocena = { etykieta: 'ksiazkowy' } as never
    expect(doPgn(dodajRuch(nowa(), 'e2e4', ocena))).toContain('{Książkowy}')
  })
  it('długa partia z komentarzami wraca z PGN bez zmian', () => {
    let p = nowa()
    const g = new Chess()
    for (let i = 0; i < 80 && !g.isGameOver(); i++) {
      const m = g.moves({ verbose: true })[(i * 7) % g.moves().length]
      g.move(m)
      p = dodajRuch(p, m.from + m.to + (m.promotion ?? ''), i % 2 ? undefined : ({ etykieta: 'niedokladnosc' } as never))
    }
    const wczytana = new Chess()
    wczytana.loadPgn(doPgn(p))
    expect(wczytana.history()).toEqual(p.ruchy.map((r) => r.san))
  })
  it('zapis partii i błędów', () => {
    const dane = new Map<string, string>()
    const m = { getItem: (k: string) => dane.get(k) ?? null, setItem: (k: string, v: string) => void dane.set(k, v) }
    zapiszPartie(m, nowa())
    zapiszPartie(m, graj('e2e4'))
    expect(wczytajPartie(m)).toHaveLength(1)
    expect(wczytajPartie(m)[0].ruchy).toHaveLength(1)
    const blad = { id: 'b1', partiaId: '1', fen: 'x', uci: 'e2e4' } as Blad
    zapiszBlad(m, blad)
    zapiszBlad(m, blad)
    expect(wczytajBledy(m)).toHaveLength(1)
    // inna próba w tej samej pozycji to ta sama karta; w następnej partii wraca od razu do powtórki
    zapiszBlad(m, { ...blad, id: 'b2', uci: 'd2d4' })
    expect(wczytajBledy(m)).toHaveLength(1)
    zapiszBlad(m, { ...blad, id: 'b3', partiaId: '2' })
    expect(wczytajBledy(m)).toMatchObject([{ id: 'b1', partiaId: '2' }])
    expect(karty(m).b1).toBeDefined()
    zapiszBlad(m, { ...blad, id: 'b4', fen: 'y' })
    expect(wczytajBledy(m)).toHaveLength(2)
    dane.set('trener.partie', 'śmieci')
    expect(wczytajPartie(m)).toEqual([])
  })
})

describe('książka debiutów', () => {
  const k = ksiazka()
  it('pozycja, nie kolejność ruchów', () => {
    const a = { ruchy: ['d2d4', 'g8f6', 'c2c4', 'e7e6', 'b1c3', 'f8b4'] }
    const b = { ruchy: ['c2c4', 'g8f6', 'b1c3', 'e7e6', 'd2d4', 'f8b4'] }
    expect(wKsiazce(k, odtworz(a).fen())).toBe(true)
    expect(nazwaDebiutu(k, b)).toBe(nazwaDebiutu(k, a))
  })
  it('nazwa zostaje po wyjściu z książki', () => {
    const p = { ruchy: ['e2e4', 'c7c5'] }
    expect(nazwaDebiutu(k, p)).toContain('Sicilian')
    expect(nazwaDebiutu(k, { ruchy: [...p.ruchy, 'h2h3', 'h7h5', 'h1h2'] })).not.toBe('')
  })
})

describe('bot Maia', () => {
  it('czarne widzą planszę jak białe', () => {
    expect(tokeny('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR b KQkq - 0 1'))
      .toEqual(tokeny('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'))
    expect(odbijRuch('e7e8q')).toBe('e2e1q')
  })
  it('losuje zgodnie z częstością i odcina ogon', () => {
    const r = [{ uci: 'a', san: 'a', p: 0.6 }, { uci: 'b', san: 'b', p: 0.37 }, { uci: 'c', san: 'c', p: 0.03 }]
    const licz: Record<string, number> = {}
    for (let i = 0; i < 1000; i++) {
      const u = wylosuj(r, 0.95, () => (i + 0.5) / 1000).uci
      licz[u] = (licz[u] ?? 0) + 1
    }
    expect(licz.c).toBeUndefined()
    expect(licz.a / 1000).toBeCloseTo(0.6 / 0.97, 2)
  })
})
