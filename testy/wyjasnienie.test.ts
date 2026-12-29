import { readFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { losujMotyw, slabosci, wybierzZMotywem } from '../src/logika/dobor'
import { bezOceny, dodajRuch, type Partia } from '../src/logika/partia'
import { ciagDalszy, jestSpokojna } from '../src/logika/puzzle'
import { ocenRuch, type Ocena } from '../src/logika/sedzia'
import { wykonaj, WARTOSC } from '../src/logika/szachy'
import { motywBledu, wyjasnij, zdobycz } from '../src/logika/wyjasnienie'
import { nowyStan, type Zadanie } from '../src/logika/zadania'
import { dopiszOcene, wczytajBledy, wczytajPartie, zapiszPartie, type Blad } from '../src/logika/zapis'
import { ksiazka, silnikNode } from './silnikNode'

const magazyn = () => {
  const d = new Map<string, string>()
  return { getItem: (k: string) => d.get(k) ?? null, setItem: (k: string, v: string) => void d.set(k, v) }
}
const zadania = JSON.parse(readFileSync('public/zadania/1100.json', 'utf8')) as Zadanie[]
const nic = { najlepszyRuch: 'a2a3', kara: null, strata: 0.3 }

describe('wyjaśnienie słowami', () => {
  it('mat rywala', () => {
    const w = wyjasnij('rnbqkbnr/pppp1ppp/8/4p3/8/5P2/PPPPP1PP/RNBQKBNR w KQkq - 0 2', 'g2g4', { najlepszyRuch: 'e2e4', kara: 'd8h4', strata: 0.5, liniaKary: ['d8h4'] })
    expect(w.skutek).toContain('Po g4 rywal ma mat w 1: Qh4#.')
    expect(w.motyw).toBe('mateIn1')
  })
  it('widełki, na które pozwolił ruch', () => {
    // skoczek d5 bije na c7 z szachem i zabiera wieżę
    const w = wyjasnij('r3k3/ppp2ppp/8/3N4/8/8/PPP2PPP/4K3 b q - 0 1', 'a7a6', { najlepszyRuch: 'e8d7', kara: 'd5c7', strata: 0.3, linia: ['e8d7'], liniaKary: ['d5c7', 'e8d7', 'c7a8', 'd7c8'] })
    expect(w.skutek).toContain('Nxc7+ i zdobywa wieżę i pionka')
    expect(w.skutek).toContain('Widełki: skoczek c7 atakuje króla e8 i wieżę a8.')
    expect(w.motyw).toBe('fork')
  })
  it('nie twierdzi, że coś ginie, gdy linia tego nie dowodzi', () => {
    const w = wyjasnij(new Chess().fen(), 'h2h4', { najlepszyRuch: 'e2e4', kara: 'd7d5', strata: 0.05, linia: ['e2e4', 'e7e5'], liniaKary: ['d7d5', 'd2d4'] })
    expect(w.skutek).toContain('nie traci od razu materiału')
    expect(w.motyw).toBeNull()
  })
  it('równa wymiana to nie zdobycz', () => {
    expect(zdobycz('4k3/8/2p5/3p4/4P3/8/8/4K3 w - - 0 1', ['e4d5', 'c6d5', 'e1e2'])?.netto).toBe(0)
  })
  it('zdobycz zgadza się z materiałem na planszy w linii z zadań', () => {
    const material = (fen: string, k: string) => new Chess(fen).board().flat().reduce((s, f) => s + (f && f.type !== 'k' ? (f.color === k ? 1 : -1) * WARTOSC[f.type] : 0), 0)
    for (const [fen, ruchy] of zadania.slice(0, 400)) {
      const g = new Chess(fen)
      const [a, ...pv] = ruchy.split(' ')
      wykonaj(g, a)
      const start = g.fen()
      const z = zdobycz(start, pv)
      const mozliwe = pv.slice(0, 7).map((u) => { wykonaj(g, u); return material(g.fen(), start.split(' ')[1]) - material(start, start.split(' ')[1]) })
      if (z) expect(mozliwe).toContain(z.netto)
    }
  })
})

describe('wyjaśnienia na prawdziwym Stockfishu', () => {
  let sf: ReturnType<typeof silnikNode>
  beforeAll(() => { sf = silnikNode() })
  afterAll(() => sf.zamknij())
  it('błędy z partii mają linie, a wyjaśnienie nie wywraca się na żadnej', async () => {
    for (const [fen, ruchy] of zadania.slice(0, 12)) {
      const uci = ruchy.split(' ')[0] // ruch, po którym zaczyna się zadanie, to błąd
      const o = await ocenRuch(sf, ksiazka(), { start: fen, ruchy: [] }, uci)
      if (o.strata < 0.05) continue
      expect(o.linia?.[0]).toBe(o.najlepszyRuch)
      expect(o.liniaKary?.[0]).toBe(o.kara)
      const w = wyjasnij(fen, uci, o)
      console.log(`${fen}\n   ${w.skutek}\n   ${w.lepiej}  [${w.motyw}]`)
      expect(w.skutek + w.lepiej).not.toMatch(/undefined|null|NaN/)
    }
  }, 120_000)
})

describe('zadania pod błędy', () => {
  const zFigura = (id: string): Blad => ({
    id, partiaId: 'p', data: '', fen: '4k3/8/8/3n4/8/8/8/3RK3 w - - 0 1', uci: 'e1e2', san: 'Ke2', etykieta: 'grubyBlad', ...nic, najlepszyRuch: 'd1d5', linia: ['d1d5'], liniaKary: [],
  })
  it('liczy motywy błędów i pomija te bez linii silnika', () => {
    expect(motywBledu(zFigura('a'))).toBe('hangingPiece')
    expect(slabosci([zFigura('a'), zFigura('b'), { ...zFigura('c'), linia: undefined }])).toEqual([{ motyw: 'hangingPiece', ile: 2 }])
  })
  it('losuje motywy tak często, jak często gracz się myli', () => {
    let x = 7
    const los = () => (x = (x * 48271) % 2147483647) / 2147483647
    const ile: Record<string, number> = {}
    for (let i = 0; i < 4000; i++) { const m = losujMotyw([{ motyw: 'fork', ile: 3 }, { motyw: 'pin', ile: 1 }], los) ?? 'zwykle'; ile[m] = (ile[m] ?? 0) + 1 }
    expect(ile.zwykle / 4000).toBeCloseTo(0.3, 1)
    expect(ile.fork / ile.pin).toBeGreaterThan(2.4)
    expect(ile.fork / ile.pin).toBeLessThan(3.6)
  })
  it('daje zadanie z motywem i bez powtórek', () => {
    const z = wybierzZMotywem(zadania, nowyStan(), 'fork')!
    expect(z[3].split(' ')).toContain('fork')
    expect(wybierzZMotywem([z], { ...nowyStan(), widziane: [z[0]] }, 'fork')).toBeNull()
  })
})

describe('mini puzzle i partia bez podpowiedzi', () => {
  it('spokojna pozycja kończy puzzle, bliski mat nie', () => {
    const l = (...cp: number[]) => cp.map((c) => ({ cp: c, pv: ['a2a3'] }))
    expect(jestSpokojna(l(50, 45, 40))).toBe(true)
    expect(jestSpokojna(l(300, 290, 0))).toBe(false)
    expect(jestSpokojna(l(300, 0))).toBe(false)
    expect(jestSpokojna([{ mate: 2, pv: [] }, ...l(1000, 1000)])).toBe(false)
  })
  it('przewija spokojne ruchy do następnego ważnego miejsca albo kończy', async () => {
    const start = new Chess().fen()
    const spokojna = (pv: string[]) => [30, 28, 25].map((cp) => ({ cp, pv }))
    const wazna = [{ cp: 300, pv: ['f3e5'] }, { cp: 0, pv: ['a2a3'] }, { cp: 0, pv: ['h2h3'] }]
    const odp = [spokojna(['g1f3', 'b8c6']), wazna]
    expect(await ciagDalszy(start, ['e2e4'], 'e7e5', async () => odp.shift()!)).toEqual(['e7e5', 'g1f3', 'b8c6'])
    const bezKonca = ['g1f3', 'g8f6', 'f3g1', 'f6g8']
    let i = 0
    expect(await ciagDalszy(start, ['e2e4'], 'e7e5', async () => { const x = spokojna(bezKonca.slice(i % 4, (i % 4) + 2)); i += 2; return x })).toBeNull()
  })
  it('ocena po partii trafia do partii i do błędów', () => {
    const m = magazyn()
    const p: Partia = { ...['f2f3', 'e7e5', 'g2g4', 'd8h4'].reduce((x, u) => dodajRuch(x, u), { id: '1', data: '', kolorGracza: 'w', eloBota: 1450, ruchy: [] } as Partia), sprawdzian: true }
    expect(bezOceny({ ...p, ruchy: p.ruchy.slice(0, 2) })).toBe(0) // partia trwa
    expect(bezOceny(p)).toBe(2)
    zapiszPartie(m, p)
    const ocena: Ocena = { etykieta: 'grubyBlad', strata: 0.5, eNajlepszy: 0.5, eZagrany: 0, najlepszyRuch: 'e2e4', kara: 'd8h4', dlaBialych: { mate: -1 }, linia: ['e2e4'], liniaKary: ['d8h4'] }
    dopiszOcene(m, p, 2, ocena)
    expect(bezOceny(wczytajPartie(m)[0])).toBe(1)
    expect(wczytajBledy(m)).toMatchObject([{ uci: 'g2g4', san: 'g4', liniaKary: ['d8h4'] }])
  })
})
