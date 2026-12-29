import { describe, expect, it } from 'vitest'
import { PAUZUJACE, ZATRZYMUJACE } from '../src/logika/ocena'
import { botPrzyjmujeRemis, dodajRuch, wynikPartii, type Partia } from '../src/logika/partia'
import { czytajKod, kolorW, nowaPartiaZnajomych, nowyKod, propozycjaRywala, rewanz, scal, stanZ, zeStanu } from '../src/logika/znajomi'
import { nowyZegar } from '../src/logika/zegar'

const para = () => {
  const a = nowaPartiaZnajomych({ kod: 'ABC234', rola: 'a', gracz: 'A', nr: 0, kolorA: 'w' }, nowyZegar(5, 2), 1450)
  return [a, zeStanu('ABC234', 'B', stanZ(a), 1450)] as const
}
/** scala stan `od` u `do` i zwraca partię */
const wyslij = (od: Partia, do_: Partia) => scal(do_, stanZ(od)).partia!

describe('partia ze znajomym', () => {
  it('kod da się przepisać małymi literami i ze spacją, a błędny odpada', () => {
    const k = nowyKod()
    expect(czytajKod(` ${k.slice(0, 3).toLowerCase()} ${k.slice(3)} `)).toBe(k)
    expect(czytajKod('ABC10O')).toBeNull()
    expect(czytajKod('ABC')).toBeNull()
  })

  it('dołączający dostaje drugi kolor i to samo tempo, w rewanżu kolory się zmieniają', () => {
    const [a, b] = para()
    expect([a.kolorGracza, b.kolorGracza]).toEqual(['w', 'b'])
    expect(b.zegar).toMatchObject({ minuty: 5, dodatek: 2 })
    expect(kolorW({ rola: 'a', kolorA: 'w', nr: 1 })).toBe('b')
    expect(kolorW({ rola: 'b', kolorA: 'w', nr: 1 })).toBe('w')
  })

  it('ruch z czasem przechodzi do drugiej strony, a powtórzona wiadomość nic nie zmienia', () => {
    let [a, b] = para()
    a = dodajRuch({ ...a, zegar: { ...a.zegar!, w: 100_000 } }, 'e2e4')
    b = wyslij(a, b)
    expect(b.ruchy.map((r) => r.san)).toEqual(['e4'])
    expect(b.zegar!.w).toBe(102_000)
    expect(b.znajomy!.jest).toBe(true)
    expect(wyslij(a, b)).toBe(b)
  })

  it('odrzuca ruch nielegalny i ruchy niezgodne z moimi', () => {
    let [a, b] = para()
    expect(scal(b, { ...stanZ(a), ruchy: ['e2e5'] }).partia!.ruchy).toEqual([])
    b = wyslij(dodajRuch(a, 'e2e4'), b)
    expect(scal(b, { ...stanZ(a), ruchy: ['d2d4', 'd7d5'] }).partia!.ruchy.map((r) => r.uci)).toEqual(['e2e4'])
  })

  it('po utracie zapisu odzyskuje ruchy obu stron', () => {
    let [a, b] = para()
    a = dodajRuch(a, 'e2e4')
    b = dodajRuch(wyslij(a, b), 'e7e5')
    a = wyslij(b, a)
    const [, swieza] = para()
    expect(wyslij(a, swieza).ruchy.map((r) => r.uci)).toEqual(['e2e4', 'e7e5'])
    expect(wyslij(b, para()[0]).ruchy).toHaveLength(2)
  })

  it('poddanie, koniec czasu i walkower dają wynik po obu stronach', () => {
    const [a, b] = para()
    expect(wynikPartii(wyslij({ ...a, poddana: true }, b))).toEqual({ wynik: '0-1', powod: 'poddanie' })
    const poCzasie = dodajRuch(a, 'e2e4')
    expect(wynikPartii(wyslij({ ...poCzasie, naCzas: 'w' }, b))?.powod).toContain('czas')
    expect(wynikPartii(wyslij({ ...a, porzucil: 'b' }, b))).toEqual({ wynik: '1-0', powod: 'opuszczenie partii' })
  })

  it('remis: propozycja, przyjęcie, a mój ruch ją odrzuca', () => {
    let [a, b] = para()
    a = dodajRuch(a, 'e2e4')
    a = { ...a, znajomy: { ...a.znajomy!, proponuje: 1 } }
    b = wyslij(a, b)
    expect(propozycjaRywala(b)).toBe(1)
    expect(propozycjaRywala(dodajRuch(b, 'e7e5'))).toBeNull()
    const zgoda = { ...b, remis: true, znajomy: { ...b.znajomy!, przyjalem: 1 } }
    expect(wynikPartii(wyslij(zgoda, a))).toEqual({ wynik: '1/2-1/2', powod: 'zgoda obu graczy' })
  })

  it('+15 s dolicza się raz', () => {
    let [a, b] = para()
    a = { ...a, znajomy: { ...a.znajomy!, dalem: 1 } }
    b = wyslij(a, b)
    expect(wyslij(a, b).zegar!.b).toBe(5 * 60_000 + 15_000)
  })

  it('przerwanie działa tylko przed pierwszym ruchem obu stron', () => {
    const [a, b] = para()
    expect(scal(b, stanZ(a, true)).przerwana).toBe(true)
    const dalej = wyslij(dodajRuch(dodajRuch(a, 'e2e4'), 'e7e5'), b)
    expect(scal(dalej, stanZ(a, true)).przerwana).toBeUndefined()
  })

  it('rewanż rusza, gdy obie strony chcą', () => {
    let [a, b] = para()
    a = { ...a, poddana: true }
    b = wyslij(a, b)
    a = { ...a, znajomy: { ...a.znajomy!, rewanz: true } }
    b = wyslij(a, b)
    expect(b.znajomy!.rywalRewanz).toBe(true)
    const nowa = scal({ ...b, znajomy: { ...b.znajomy!, rewanz: true } }, stanZ(a)).nowa!
    expect(nowa.kolorGracza).toBe('w')
    expect(nowa.znajomy).not.toHaveProperty('rewanz')
    expect(rewanz({ ...a, znajomy: { ...a.znajomy!, przyjalem: 1, proponuje: 1 } }).znajomy).not.toHaveProperty('przyjalem')
    // druga strona widzi już nową partię i też do niej przechodzi
    expect(scal(a, stanZ(nowa)).nowa!.id).toBe(nowa.id)
  })
})

describe('gra z botem', () => {
  it('niedokładność trafia do błędów, ale nie zatrzymuje partii', () => {
    expect(ZATRZYMUJACE).toContain('niedokladnosc')
    expect(PAUZUJACE).not.toContain('niedokladnosc')
  })

  it('bot przyjmuje remis, gdy stoi gorzej albo po 20 ruchach w równej pozycji', () => {
    expect(botPrzyjmujeRemis(0, 10)).toBe(false)
    expect(botPrzyjmujeRemis(0, 40)).toBe(true)
    expect(botPrzyjmujeRemis(100, 80)).toBe(false)
    expect(botPrzyjmujeRemis(-200, 12)).toBe(true)
  })
})
