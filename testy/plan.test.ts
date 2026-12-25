import { describe, expect, it } from 'vitest'
import { bledyPartii, dalej, dzisiaj, grube, jestCicha, partiaZaliczona, pomiar, pozycjeZPartii, skonczony, tropy, wybierzGrozby, wybierzWarianty, zagrozenia, zapiszDzien, type Dzien, type StanNauki } from '../src/logika/plan'
import { zGry, type GraChessCom } from '../src/logika/chessCom'
import { dodajRuch, type Partia } from '../src/logika/partia'
import { karty, zapiszWynik } from '../src/logika/powtorki'
import { odtworz } from '../src/logika/szachy'
import { dodajPartie, wczytajPartie, type Blad } from '../src/logika/zapis'

const magazyn = () => {
  const d = new Map<string, string>()
  return { getItem: (k: string) => d.get(k) ?? null, setItem: (k: string, v: string) => void d.set(k, v) }
}
const fen = (ruchy: string) => odtworz({ ruchy: ruchy ? ruchy.split(' ') : [] }).fen()
const pusty: StanNauki = { dni: [], biale: 'wloska', czarne: 'caro' }

describe('plan dnia', () => {
  const dzis = new Date('2026-12-25T12:00:00'), jutro = new Date('2026-12-26T12:00:00')
  it('zaczyna od A i przechodzi na B dopiero po skończonym dniu', () => {
    let d = dzisiaj(pusty, dzis)
    expect(d).toMatchObject({ typ: 'A', krok: 0 })
    const niedokonczony = zapiszDzien(pusty, dalej(d))
    expect(dzisiaj(niedokonczony, jutro).typ).toBe('A')
    for (let i = 0; i < 100 && !skonczony(d); i++) d = dalej(d)
    const s = zapiszDzien(pusty, d)
    expect(s.od).toBe('2026-12-25')
    expect(dzisiaj(s, dzis)).toEqual(d)
    expect(dzisiaj(s, jutro)).toMatchObject({ typ: 'B', krok: 0 })
  })
  it('krok zamyka się po wymaganej liczbie, także mniejszej niż w planie', () => {
    const d: Dzien = { data: 'x', typ: 'A', krok: 0, licznik: 0 }
    expect(dalej(d)).toMatchObject({ krok: 0, licznik: 1 })
    expect(dalej(d, 1, 1)).toMatchObject({ krok: 1, licznik: 0 })
  })
})

describe('co mi grozi', () => {
  it('niebroniony pionek zaatakowany skoczkiem jest zagrożony', () => {
    expect(zagrozenia(fen('e2e4 e7e5 g1f3'))).toEqual({ pola: ['e5'], mat: false })
  })
  it('broniony pionek nie jest zagrożony', () => {
    expect(zagrozenia(fen('e2e4 e7e5 g1f3 b8c6 f1c4'))!.pola).toEqual([])
  })
  it('groźba mata w 1 wskazuje króla', () => {
    const g = zagrozenia(fen('e2e4 e7e5 f1c4 b8c6 d1h5'))!
    expect(g.mat).toBe(true)
    expect(g.pola).toContain('e8')
  })
  it('przy szachu nie ma pytania', () => {
    expect(zagrozenia(fen('e2e4 f7f6 d2d4 g7g5 d1h5'))).toBeNull()
  })
  it('ok. 3 z 10 pozycji są bez groźby', () => {
    const groza = ['e2e4 e7e5 g1f3', 'e2e4 d7d5', 'd2d4 e7e5', 'e2e4 g8f6', 'e2e4 b8c6 f1b5 a7a6', 'e2e4 e7e5 d1h5', 'd2d4 d7d5 c2c4']
    const spokoj = ['e2e4 e7e5', 'd2d4 d7d5', 'e2e4 c7c6', 'g1f3 g8f6']
    const l = wybierzGrozby([...groza, ...spokoj].map((r) => ({ fen: fen(r) })), 7)
    expect(l.filter((x) => !x.pola.length).length).toBeGreaterThanOrEqual(2)
    expect(l.length).toBeLessThanOrEqual(7)
  })
  it('bierze pozycje, gdy gracz jest na ruchu, z ostatnim ruchem rywala', () => {
    let p: Partia = { id: '1', data: '2026-12-24', kolorGracza: 'b', eloBota: 1450, ruchy: [] }
    for (const u of ['e2e4', 'e7e5', 'g1f3', 'b8c6']) p = dodajRuch(p, u)
    expect(pozycjeZPartii([p], 0).map((x) => x.ostatni)).toEqual(['e2e4', 'g1f3'])
  })
})

describe('co tu zagrać i otwarcia', () => {
  it('cicha pozycja nie ma wiszących figur', () => {
    expect(jestCicha(fen(''))).toBe(true)
    expect(jestCicha(fen('e2e4 d7d5'))).toBe(false)
  })
  it('tropy mówią o niewyprowadzonych figurach', () => {
    expect(tropy(fen('')).join(' ')).toContain('skoczek b1')
  })
  it('najpierw zaległe, potem nowe na zmianę kolorami', () => {
    const m = magazyn()
    const teraz = new Date('2026-12-25T12:00:00')
    zapiszWynik(m, 'b2', false, new Date('2026-12-20'))
    const b = [{ id: 'b1' }, { id: 'b2' }], c = [{ id: 'c1' }]
    expect(wybierzWarianty(b, c, [], karty(m), 3, teraz).map((x) => x.id)).toEqual(['b2', 'b1', 'c1'])
  })
})

const gra = (id: string, dzien: string, straty: number[]): Partia => ({
  id, data: `${dzien}T12:00:00.000Z`, kolorGracza: 'w', eloBota: 1450,
  chessCom: { przeciwnik: 'x', ranking: 700, tempo: 'blitz', mojRanking: 720, wynik: '1-0', powod: 'mat' },
  ruchy: straty.flatMap((strata) => [{ uci: 'e2e4', san: 'e4', ocena: { strata } as never }, { uci: 'e7e5', san: 'e5' }]),
})

describe('pomiar', () => {
  it('liczy grube błędy na 100 ruchów, dopiero od 5 partii', () => {
    const partie = [1, 2, 3, 4, 5].map((i) => gra(`${i}`, '2026-12-20', [0, 0.3, 0, 0]))
    expect(grube(partie.slice(1))).toBeNull()
    expect(grube(partie)!.naSto).toBeCloseTo(25)
  })
  it('rozdziela przed i po starcie planu', () => {
    const przed = [1, 2, 3, 4, 5].map((i) => gra(`a${i}`, '2026-12-20', [0.3, 0]))
    const po = [1, 2, 3, 4, 5].map((i) => gra(`b${i}`, '2026-12-28', [0, 0]))
    const m = pomiar([...przed, ...po], '2026-12-25')
    expect([m.przed!.naSto, m.po!.naSto]).toEqual([50, 0])
    expect(m.rankingi).toHaveLength(10)
  })
  it('import zapisuje tempo i ranking, a starym partiom je dopisuje', () => {
    const g: GraChessCom = { url: 'x/live/1', pgn: '1. e4 e5', rules: 'chess', time_class: 'blitz', end_time: 1_800_000_000,
      white: { username: 'ja', rating: 731, result: 'win' }, black: { username: 'on', rating: 700, result: 'resigned' } }
    const p = zGry(g, 'ja')!
    expect(p.chessCom).toMatchObject({ tempo: 'blitz', mojRanking: 731 })
    const m = magazyn()
    dodajPartie(m, [{ ...p, chessCom: { ...p.chessCom!, tempo: undefined, mojRanking: undefined } }])
    expect(dodajPartie(m, [p])).toBe(0)
    expect(wczytajPartie(m)[0].chessCom!.mojRanking).toBe(731)
  })
  it('partia z planu nie liczy się po poddaniu w 2 ruchu', () => {
    const p: Partia = { id: '1', data: '', kolorGracza: 'w', eloBota: 1, ruchy: [], poddana: true }
    expect(partiaZaliczona(p)).toBe(false)
  })
  it('do analizy idą najwyżej 3 najgorsze błędy partii', () => {
    const b = [0.1, 0.4, 0.2, 0.3].map((strata) => ({ partiaId: 'p', strata }) as Blad)
    expect(bledyPartii(b, 'p').map((x) => x.strata)).toEqual([0.4, 0.3, 0.2])
  })
})
