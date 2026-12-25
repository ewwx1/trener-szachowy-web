import { describe, expect, it } from 'vitest'
import { cele, czyPromocja, widziane, wSzachu, koniec2, losuj, numer, odtworz2, POSTACIE, pustyStan, start, wykonajRuch, type Figura, type Stan2 } from '../src/logika/chess2'
import { wynikPartii } from '../src/logika/partia'
import { nowaPartiaZnajomych, rewanz, scal, stanZ, zeStanu } from '../src/logika/znajomi'

function ustaw(figury: Record<string, string>, tura: 'w' | 'b' = 'w'): Stan2 {
  const pola: (Figura | null)[] = Array(64).fill(null)
  // trzecia litera to przebranie, np. 'wqp' = hetman udający pionka
  for (const [p, f] of Object.entries(figury)) pola[numer(p)] = { k: f[0] as 'w', t: f[1] as 'p', ...(f[2] && { ukryta: f[2] as 'p' }) }
  return pustyStan(pola, tura)
}
const na = (s: Stan2, p: string) => { const f = s.pola[numer(p)]; return f ? f.k + f.t : null }
const posortowane = (s: Stan2, z: string) => cele(s, z).sort()
const krole = { a1: 'wk', h8: 'bk' }

describe('postacie', () => {
  it('człowiek chodzi jak król i jak skoczek', () => {
    expect(cele(ustaw({ ...krole, d4: 'wM' }), 'd4')).toHaveLength(16)
  })

  it('niedźwiedź sięga wszystkich 24 pól w kwadracie 5×5, także przez figury', () => {
    const c = cele(ustaw({ ...krole, d4: 'wD', d5: 'bp', c4: 'wp' }), 'd4')
    expect(c).toHaveLength(23) // bez pola z własnym pionkiem
    expect(c).toContain('d6')
    expect(c).toContain('d5')
  })

  it('niedźwiedź daje szacha z dwóch pól i pilnuje całego otoczenia', () => {
    expect(wykonajRuch(ustaw({ a1: 'wk', e8: 'bk', e4: 'wD' }), 'e4e6')!.ruch.zapis).toBe('Nie6#') // sam niedźwiedź potrafi zamatować
  })

  it('baran nie bije, skacze o jedno lub dwa pola na puste', () => {
    const c = posortowane(ustaw({ a1: 'wk', h8: 'bk', d4: 'wA', d5: 'wp' }), 'd4')
    expect(c).not.toContain('d5')
    expect(c).toContain('d6')
    expect(c).toContain('f6')
  })

  it('odepchnięty leci do brzegu, a gdy wpadnie na figurę, ginie (jak na filmie)', () => {
    const a = wykonajRuch(ustaw({ a1: 'wk', f6: 'bk', c4: 'bp', c2: 'wA' }), 'c2c3')!.stan
    expect(na(a, 'c8')).toBe('bp') // na planszy 8×8 brzeg to 8. rząd
    expect(na(a, 'c4')).toBeNull()
    const b = wykonajRuch(ustaw({ a1: 'wk', f6: 'bk', c2: 'wA', d2: 'bn', d1: 'wb' }), 'c2d3')!
    expect(na(b.stan, 'd2')).toBeNull()
    expect(na(b.stan, 'd1')).toBe('wb')
    expect(b.ruch.zbite).toEqual([numer('d2')])
  })

  it('baran nie rusza króla ani swoich, a pionek zepchnięty na ostatni rząd awansuje', () => {
    const s = wykonajRuch(ustaw({ h2: 'wk', d6: 'bk', d4: 'bp', c5: 'wA', e1: 'wn' }), 'c5d5')!.stan
    expect(na(s, 'd6')).toBe('bk')
    expect(na(s, 'd1')).toBe('bq') // czarny pionek zsunął się z d4 na d1
    expect(na(s, 'e1')).toBe('wn')
  })

  it('nie wolno odsłonić własnego króla odepchnięciem', () => {
    // skoczek na c3 zasłania białego króla przed wieżą; baran by go odepchnął
    const s = ustaw({ c1: 'wk', h8: 'bk', c3: 'bn', c8: 'br', b4: 'wA' })
    expect(cele(s, 'b4')).not.toContain('b3')
  })

  it('krokodyl przejmuje ruchy zbitych i je zachowuje', () => {
    let s = ustaw({ a1: 'wk', f2: 'bk', c3: 'wC', d4: 'br', a4: 'bb' })
    expect(cele(s, 'c3')).toHaveLength(14) // król i do 3 pól prosto
    s = wykonajRuch(s, 'c3d4')!.stan
    s = wykonajRuch(s, 'f2e1')!.stan
    expect(cele(s, 'd4')).toContain('a4') // jak wieża
    s = wykonajRuch(s, 'd4a4')!.stan
    expect(s.pola[numer('a4')]!.moce).toEqual(['r', 'b'])
  })

  it('po zbiciu hetmana krokodyl chodzi jak goniec i wieża', () => {
    const s = wykonajRuch(ustaw({ ...krole, c3: 'wC', c4: 'bq' }), 'c3c4')!.stan
    expect(s.pola[numer('c4')]!.moce).toEqual(['b', 'r'])
  })
})

describe('ukryte figury', () => {
  const los = losuj('ABCDEF-0')

  it('strony mają inne postacie, inne miejsca i inne pionki-hetmany', () => {
    for (let i = 0; i < 500; i++) {
      const { w, b } = losuj(`K${i}-0`)
      expect(w.postac).not.toBe(b.postac)
      expect(w.kolumna).not.toBe(b.kolumna)
      expect(w.pion).not.toBe(b.pion)
    }
    const s = start(los)
    const pion = 'abcdefgh'[los.b.pion] + '7'
    expect(widziane(s.pola, 'w')[numer(pion)]).toEqual({ k: 'b', t: 'p' })
    expect(s.pola[numer(pion)]!.t).toBe('q')
  })

  it('zwykły ruch nie zdradza, a ruch niemożliwy dla przebrania zdradza', () => {
    const s = ustaw({ a1: 'wk', h6: 'bk', c2: 'wqp' })
    const cicho = wykonajRuch(s, 'c2c4')!
    expect(cicho.ruch.zapis).toBe('c4')
    expect(cicho.ruch.ujawnione).toEqual([])
    expect(cicho.stan.pola[numer('c4')]!.ukryta).toBe('p')
    const glosno = wykonajRuch(s, 'c2f5')!
    expect(glosno.ruch.zapis).toBe('Qf5')
    expect(glosno.ruch.ujawnione).toMatchObject([{ t: 'q', udawal: 'p', zbita: false }])
  })

  it('szach z przebrania zdradza figurę', () => {
    const s = wykonajRuch(ustaw({ a1: 'wk', e8: 'bk', e2: 'wqp' }), 'e2e3')!
    expect(s.ruch.zapis).toBe('Qe3+')
    expect(s.stan.pola[numer('e3')]!.ukryta).toBeUndefined()
  })

  it('figura zdradza się, gdy przez nią król nie może wejść na pole wyglądające na bezpieczne', () => {
    // hetman udający pionka na a3 pilnuje trzeciego rzędu, czyli pola przed czarnym królem na g4
    const s = wykonajRuch(ustaw({ a1: 'wk', g4: 'bk', a2: 'wqp' }), 'a2a3')!
    expect(s.stan.pola[numer('a3')]!.ukryta).toBeUndefined()
    expect(s.ruch.ujawnione).toHaveLength(1)
  })

  it('zbita w przebraniu wychodzi na jaw', () => {
    const w = wykonajRuch(ustaw({ a1: 'wk', h8: 'bk', d5: 'bqp', e4: 'wp' }), 'e4d5')!
    expect(w.ruch.ujawnione).toMatchObject([{ k: 'b', t: 'q', zbita: true }])
  })

  it('pionka-hetmana da się zbić w przelocie po ruchu o dwa', () => {
    const s = wykonajRuch(ustaw({ a1: 'wk', h6: 'bk', c2: 'wqp', d4: 'bp' }), 'c2c4')!.stan
    const po = wykonajRuch(s, 'd4c3')!
    expect(na(po.stan, 'c4')).toBeNull()
    expect(po.ruch.ujawnione).toMatchObject([{ t: 'q', zbita: true }])
  })

  it('pionek może awansować na dziwną postać', () => {
    const s = ustaw({ a1: 'wk', h6: 'bk', c7: 'wp' })
    expect(czyPromocja(s, 'c7', 'c8')).toBe(true)
    const po = wykonajRuch(s, 'c7c8a')!
    expect(na(po.stan, 'c8')).toBe('wA')
    expect(po.ruch.zapis).toBe('c8=Ba')
    expect(wykonajRuch(s, 'c7c8')).toBeNull()
    expect(na(wykonajRuch(s, 'c7c8d')!.stan, 'c8')).toBe('wD')
  })

  it('przebrany hetman na końcu planszy wybiera figurę i się ujawnia', () => {
    const po = wykonajRuch(ustaw({ a1: 'wk', h6: 'bk', c7: 'wqp' }), 'c7c8m')!
    expect(na(po.stan, 'c8')).toBe('wM')
    expect(po.stan.pola[numer('c8')]!.ukryta).toBeUndefined()
  })
})

describe('partia', () => {
  it('losowanie jest powtarzalne i daje każdą postać, miejsce i pionka', () => {
    const l = Array.from({ length: 2000 }, (_, i) => losuj(`KOD${i}-0`).b)
    expect(losuj('ABCDEF-0')).toEqual(losuj('ABCDEF-0'))
    expect(new Set(l.map((x) => x.postac)).size).toBe(4)
    expect(new Set(l.map((x) => x.kolumna)).size).toBe(4)
    expect(new Set(l.map((x) => x.pion)).size).toBe(8)
  })

  it('losowe partie zawsze się kończą i nie gubią króla', () => {
    let los = 7
    const rnd = (n: number) => (los = (los * 48271) % 2147483647) % n
    for (let g = 0; g < 40; g++) {
      const uci: string[] = []
      let { stan } = odtworz2(`T${g}`, uci)
      while (!koniec2(stan) && uci.length < 200) {
        const ruchy = stan.pola.flatMap((f, i) => {
          if (!f || f.k !== stan.tura) return []
          const z = 'abcdefgh'[i % 8] + (Math.floor(i / 8) + 1)
          return cele(stan, z).map((c) => z + c + (czyPromocja(stan, z, c) ? 'qmdac'[rnd(5)] : ''))
        })
        const u = ruchy[rnd(ruchy.length)]
        stan = wykonajRuch(stan, u)!.stan
        uci.push(u)
        expect(stan.pola.filter((f) => f?.t === 'k')).toHaveLength(2)
        // nikt nie stoi w szachu od figury, która dalej się ukrywa
        if (wSzachu(stan)) expect(wSzachu({ ...stan, pola: widziane(stan.pola, stan.tura) })).toBe(true)
      }
    }
  }, 60_000)

  it('obie strony mają to samo: wariant przechodzi przez łącze i rewanż', () => {
    const a = nowaPartiaZnajomych({ kod: 'ABCDEF', rola: 'a', gracz: 'x', nr: 0, kolorA: 'w' }, undefined, 1500, 'chess_v2')
    const b = zeStanu('ABCDEF', 'y', stanZ(a), 1500)
    expect(b.wariant).toBe('chess_v2')
    const po = scal(b, { ...stanZ(a), ruchy: ['h2h3'] }).partia!
    expect(po.ruchy).toHaveLength(1)
    expect(wynikPartii(po)).toBeNull()
    expect(scal(b, { ...stanZ(a), ruchy: ['h2h5'] }).partia!.ruchy).toHaveLength(0)
    expect(rewanz(po).wariant).toBe('chess_v2')
  })
})

it('litery postaci nie pokrywają się z literami zwykłych figur (inaczej goniec wygląda jak postać)', () => {
  for (const p of Object.keys(POSTACIE)) expect('PNBRQK').not.toContain(p)
})
