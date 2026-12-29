// chess_v2: każda strona ma inną dziwną postać w przebraniu skoczka albo gońca i pionka, który naprawdę jest hetmanem.
// chess.js ich nie zna, więc wariant ma własne zasady. Stockfish też ich nie zna: w tym trybie nie ma ocen.

export type Kolor = 'w' | 'b'
/** M człowiek, D niedźwiedź, A baran, C krokodyl (litery inne niż PNBRQK, bo z nich powstają kody rysunków) */
export type Postac = 'M' | 'D' | 'A' | 'C'
export type Typ = 'p' | 'n' | 'b' | 'r' | 'q' | 'k' | Postac
/** co krokodyl przejął po zbitych: skoczek, goniec, wieża, skok niedźwiedzia */
export type Moc = 'n' | 'b' | 'r' | 'D'

/** `ukryta`: za kogo figura się podaje, dopóki się nie zdradzi */
export interface Figura { k: Kolor; t: Typ; moce?: Moc[]; ukryta?: 'n' | 'b' | 'p' }

export interface Stan2 {
  /** 64 pola, a1 = 0, h8 = 63 */
  pola: (Figura | null)[]
  tura: Kolor
  /** prawa do roszady: podzbiór "KQkq" */
  roszady: string
  /** pole za pionkiem, który właśnie skoczył o dwa; -1 = brak */
  przelot: number
  /** półruchy bez bicia i ruchu pionka */
  bezBicia: number
  /** pozycje od ostatniego bicia, do trzykrotnego powtórzenia */
  historia: string[]
}

/** `kolumna`: za którego skoczka lub gońca stoi postać; `pion`: który pionek jest hetmanem */
export interface Losowanie { postac: Postac; kolumna: number; pion: number }

export const POSTACIE: Record<Postac, { nazwa: string; skrot: string; opis: string }> = {
  M: { nazwa: 'Człowiek', skrot: 'Cz', opis: 'Chodzi i bije jak król albo jak skoczek.' },
  D: { nazwa: 'Niedźwiedź', skrot: 'Ni', opis: 'Skacze i bije na każdym polu w kwadracie 5×5 wokół siebie, także przez figury.' },
  A: { nazwa: 'Baran', skrot: 'Ba', opis: 'Skacze o 1 lub 2 pola w linii prostej albo po skosie, tylko na puste. Po ruchu odpycha figury rywala stojące obok (8 stron): lecą, aż coś je zatrzyma. Uderzenie w inną figurę miażdży, brzeg planszy tylko zatrzymuje. Króla nie rusza.' },
  C: { nazwa: 'Krokodyl', skrot: 'Kr', opis: 'Chodzi jak król albo do 3 pól prosto. Po każdym biciu przejmuje też ruchy zbitej figury i zachowuje je do końca partii.' },
}

const PROSTE = [[1, 0], [-1, 0], [0, 1], [0, -1]]
const SKOSY = [[1, 1], [1, -1], [-1, 1], [-1, -1]]
const WOKOL = [...PROSTE, ...SKOSY]
const SKOCZEK = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]]
const DWA_DALEJ = [-2, -1, 0, 1, 2].flatMap((x) => [-2, -1, 0, 1, 2].map((y) => [x, y])).filter(([x, y]) => Math.max(Math.abs(x), Math.abs(y)) === 2)

export const numer = (pole: string) => pole.charCodeAt(0) - 97 + (Number(pole[1]) - 1) * 8
export const nazwaPola = (i: number) => 'abcdefgh'[i % 8] + (Math.floor(i / 8) + 1)
const przesun = (i: number, [x, y]: number[]) => {
  const k = (i % 8) + x, r = Math.floor(i / 8) + y
  return k < 0 || k > 7 || r < 0 || r > 7 ? -1 : r * 8 + k
}
const inny = (k: Kolor): Kolor => (k === 'w' ? 'b' : 'w')

/** Obie strony liczą to samo z kodu gry i numeru partii, więc niczego nie trzeba przesyłać. */
export function losuj(ziarno: string): Record<Kolor, Losowanie> {
  let h = 2166136261
  for (const c of ziarno) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0
  /** bierze z listy i wyjmuje, więc druga strona dostaje co innego */
  const wez = <T,>(lista: T[]): T => {
    h = (Math.imul(h ^ (h >>> 15), 2246822519) + 1) >>> 0
    return lista.splice((h >>> 8) % lista.length, 1)[0]
  }
  const postacie: Postac[] = ['M', 'D', 'A', 'C']
  const kolumny = [1, 2, 5, 6]
  const piony = [0, 1, 2, 3, 4, 5, 6, 7]
  const strona = (): Losowanie => ({ postac: wez(postacie), kolumna: wez(kolumny), pion: wez(piony) })
  return { w: strona(), b: strona() }
}

export const pustyStan = (pola: (Figura | null)[], tura: Kolor = 'w', roszady = ''): Stan2 =>
  ({ pola, tura, roszady, przelot: -1, bezBicia: 0, historia: [] })

export function start(l: Record<Kolor, Losowanie>): Stan2 {
  const pola: (Figura | null)[] = Array(64).fill(null)
  const tyl: Typ[] = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r']
  for (let x = 0; x < 8; x++) {
    pola[x] = { k: 'w', t: tyl[x] }; pola[8 + x] = { k: 'w', t: 'p' }
    pola[56 + x] = { k: 'b', t: tyl[x] }; pola[48 + x] = { k: 'b', t: 'p' }
  }
  for (const k of ['w', 'b'] as const) {
    const { postac, kolumna, pion } = l[k]
    pola[(k === 'w' ? 0 : 56) + kolumna] = { k, t: postac, ukryta: tyl[kolumna] as 'n' | 'b' }
    pola[(k === 'w' ? 8 : 48) + pion] = { k, t: 'q', ukryta: 'p' }
  }
  const s = pustyStan(pola, 'w', prawa(pola, 'KQkq'))
  return { ...s, historia: [klucz(s)] }
}

/** Prawo do roszady zostaje, gdy król i wieża dalej stoją u siebie (baran potrafi wieżę przestawić). */
function prawa(pola: (Figura | null)[], bylo: string) {
  const stoi = (i: number, t: Typ, k: Kolor) => pola[i]?.t === t && pola[i]?.k === k
  const w: Record<string, [number, number, Kolor]> = { K: [4, 7, 'w'], Q: [4, 0, 'w'], k: [60, 63, 'b'], q: [60, 56, 'b'] }
  return [...bylo].filter((z) => { const [krol, wieza, k] = w[z]; return stoi(krol, 'k', k) && stoi(wieza, 'r', k) }).join('')
}

const klucz = (s: Stan2) => s.pola.map((f) => (f ? f.k + f.t + (f.moce?.join('') ?? '') + (f.ukryta ?? '') : '.')).join('') + s.tura + s.roszady + s.przelot

/** Pola, na które figura z `i` może iść albo bić (bez pionka, roszady i sprawdzania szacha). Baran nie bije. */
function zasieg(pola: (Figura | null)[], i: number, f: Figura): number[] {
  const wynik = new Set<number>()
  const krok = (kierunki: number[][]) => {
    for (const d of kierunki) {
      const p = przesun(i, d)
      if (p >= 0 && pola[p]?.k !== f.k) wynik.add(p)
    }
  }
  const slizg = (kierunki: number[][]) => {
    for (const d of kierunki) {
      for (let p = przesun(i, d); p >= 0 && pola[p]?.k !== f.k; p = przesun(p, d)) {
        wynik.add(p)
        if (pola[p]) break
      }
    }
  }
  const t = f.t
  if (t === 'n') krok(SKOCZEK)
  if (t === 'b' || t === 'q') slizg(SKOSY)
  if (t === 'r' || t === 'q') slizg(PROSTE)
  if (t === 'k' || t === 'M') krok(WOKOL)
  if (t === 'M') krok(SKOCZEK)
  if (t === 'D') krok([...WOKOL, ...DWA_DALEJ])
  if (t === 'A') for (const [x, y] of WOKOL) for (const n of [1, 2]) { const p = przesun(i, [x * n, y * n]); if (p >= 0 && !pola[p]) wynik.add(p) }
  if (t === 'C') {
    krok(WOKOL)
    for (const d of PROSTE) {
      for (let n = 0, p = przesun(i, d); n < 3 && p >= 0 && pola[p]?.k !== f.k; n++, p = przesun(p, d)) {
        wynik.add(p)
        if (pola[p]) break
      }
    }
    if (f.moce?.includes('n')) krok(SKOCZEK)
    if (f.moce?.includes('b')) slizg(SKOSY)
    if (f.moce?.includes('r')) slizg(PROSTE)
    if (f.moce?.includes('D')) krok(DWA_DALEJ)
  }
  return [...wynik]
}

function atakuje(pola: (Figura | null)[], i: number, cel: number): boolean {
  const f = pola[i]!
  if (f.t === 'A') return false
  if (f.t === 'p') return [-1, 1].some((x) => przesun(i, [x, f.k === 'w' ? 1 : -1]) === cel)
  return zasieg(pola, i, f).includes(cel)
}

const atakowane = (pola: (Figura | null)[], cel: number, przez: Kolor) => pola.some((f, i) => f?.k === przez && atakuje(pola, i, cel))

export function wSzachu(s: Stan2, k: Kolor = s.tura): boolean {
  const krol = s.pola.findIndex((f) => f?.t === 'k' && f.k === k)
  return krol >= 0 && atakowane(s.pola, krol, inny(k))
}

export interface Ruch {
  uci: string
  zapis: string
  /** pola, z których figura znikła zbita albo zmiażdżona */
  zbite: number[]
  /** figury, które w tym ruchu się zdradziły albo zginęły w przebraniu */
  ujawnione: Ujawnienie[]
}

export interface Ujawnienie { k: Kolor; t: Typ; udawal: 'n' | 'b' | 'p'; zbita: boolean }

const ujawnienie = (f: Figura, zbita = false): Ujawnienie => ({ k: f.k, t: f.t, udawal: f.ukryta!, zbita })
/** pionek albo hetman, który go udaje */
const jakPionek = (f: Figura) => f.t === 'p' || f.ukryta === 'p'
const ostatniRzad = (i: number, k: Kolor) => Math.floor(i / 8) === (k === 'w' ? 7 : 0)

/** Wykonuje ruch bez sprawdzania legalności. */
function zastosuj(s: Stan2, z: number, na: number, promocja?: string) {
  const pola = s.pola.slice()
  const f = pola[z]!
  const zbite: number[] = []
  const zabite: Figura[] = []
  let pchniete = false
  const zabij = (i: number, x: Figura) => { zbite.push(i); zabite.push(x) }
  let ofiara = pola[na]
  if (ofiara) zabij(na, ofiara)
  // bicie w przelocie; hetman w przebraniu pionka też je umie
  const skosOJeden = Math.abs((na % 8) - (z % 8)) === 1 && na - z === (f.k === 'w' ? 8 : -8) + ((na % 8) - (z % 8))
  if (jakPionek(f) && na === s.przelot && !ofiara && skosOJeden) {
    const p = na + (f.k === 'w' ? -8 : 8)
    ofiara = pola[p]
    if (ofiara) zabij(p, ofiara)
    pola[p] = null
  }
  let po: Figura = f
  if (f.t === 'C' && ofiara) {
    const nowe: Partial<Record<Typ, Moc[]>> = { n: ['n'], b: ['b'], r: ['r'], q: ['b', 'r'], D: ['D'], M: ['n'], C: ofiara.moce }
    po = { ...f, moce: [...new Set([...(f.moce ?? []), ...(nowe[ofiara.t] ?? [])])] }
  }
  if (jakPionek(f) && ostatniRzad(na, f.k)) po = { k: f.k, t: (promocja ?? 'q') as Typ }
  pola[z] = null
  pola[na] = po
  // roszada: przestawia też wieżę
  if (f.t === 'k' && Math.abs(na - z) === 2) {
    const [od, doo] = na > z ? [z + 3, z + 1] : [z - 4, z - 1]
    pola[doo] = pola[od]
    pola[od] = null
  }
  // baran odpycha sąsiadów rywala w osiem stron
  if (f.t === 'A') {
    for (const d of WOKOL) {
      const s1 = przesun(na, d)
      const x = s1 >= 0 ? pola[s1] : null
      if (!x || x.k === f.k || x.t === 'k') continue
      let p = s1
      while (przesun(p, d) >= 0 && !pola[przesun(p, d)]) p = przesun(p, d)
      const wpada = przesun(p, d) >= 0
      if (!wpada && p === s1) continue // stoi na brzegu
      pchniete = true
      pola[s1] = null
      if (wpada) { zabij(p, x); continue } // wpadł na figurę
      // pionek zepchnięty na rząd przemiany rywala awansuje
      pola[p] = x.t === 'p' && ostatniRzad(p, x.k) ? { k: x.k, t: 'q' } : x
    }
  }
  const pionek = jakPionek(f)
  const stan: Stan2 = {
    pola, tura: inny(s.tura), roszady: prawa(pola, s.roszady),
    przelot: pionek && Math.abs(na - z) === 16 && Math.floor(z / 8) === (f.k === 'w' ? 1 : 6) ? (z + na) / 2 : -1,
    bezBicia: zbite.length || pionek ? 0 : s.bezBicia + 1,
    historia: s.historia,
  }
  return { stan: { ...stan, historia: [...(stan.bezBicia ? s.historia : []), klucz(stan)] }, zbite, zabite, pchniete }
}

/** Plansza taka, jaką widzi strona `kto`: przebrania rywala udają zwykłe figury. */
export const widziane = (pola: (Figura | null)[], kto: Kolor) =>
  pola.map((f): Figura | null => (f && f.k !== kto && f.ukryta ? { k: f.k, t: f.ukryta } : f))

/**
 * Ukryta figura nie może po cichu zabraniać ruchu. Zdradza się, gdy szachuje, gdy jej przebranie „szachuje” na niby
 * albo gdy przez nią ruch, który wygląda na dozwolony, jest niedozwolony.
 */
function odslon(stan: Stan2): { stan: Stan2; ujawnione: Ujawnienie[] } {
  const ja = stan.tura, rywal = inny(ja)
  const ujawnione: Ujawnienie[] = []
  let s = stan
  for (;;) {
    const ukryte = s.pola.flatMap((f, i) => (f?.k === rywal && f.ukryta ? [i] : []))
    const krol = s.pola.findIndex((f) => f?.t === 'k' && f.k === ja)
    if (!ukryte.length || krol < 0) break
    const widok = { ...s, pola: widziane(s.pola, ja) }
    const winne = new Set(ukryte.filter((i) => atakuje(s.pola, i, krol) || atakuje(widok.pola, i, krol)))
    const obwin = (pola: (Figura | null)[], cel: number) => pola.forEach((f, i) => {
      if (f?.k === rywal && f.ukryta && atakuje(pola, i, cel)) winne.add(s.pola.indexOf(f))
    })
    s.pola.forEach((f, z) => {
      if (f?.k !== ja) return
      const prawdziwe = kandydaci(s, z)
      for (const na of kandydaci(widok, z)) {
        if (wSzachu(zastosuj(widok, z, na).stan, ja)) continue
        if (!prawdziwe.includes(na)) { for (const p of [z, (z + na) / 2, na]) obwin(s.pola, p); continue }
        const po = zastosuj(s, z, na).stan
        obwin(po.pola, po.pola.findIndex((x) => x?.t === 'k' && x.k === ja))
      }
    })
    winne.delete(-1)
    if (!winne.size) break
    const pola = s.pola.slice()
    for (const i of winne) {
      ujawnione.push(ujawnienie(pola[i]!))
      pola[i] = { ...pola[i]!, ukryta: undefined }
    }
    s = { ...s, pola }
  }
  if (s !== stan) s = { ...s, historia: [...s.historia.slice(0, -1), klucz(s)] }
  return { stan: s, ujawnione }
}

/** Pola docelowe bez sprawdzania, czy własny król zostaje pod biciem. */
function kandydaci(s: Stan2, z: number): number[] {
  const f = s.pola[z]!
  if (f.t === 'p') {
    const kier = f.k === 'w' ? 1 : -1
    const rzad = Math.floor(z / 8)
    const wynik: number[] = []
    const jeden = przesun(z, [0, kier])
    if (jeden >= 0 && !s.pola[jeden]) {
      wynik.push(jeden)
      // pionek zepchnięty przez barana na własny brzeg też idzie dalej, ale skacze o dwa tylko ze swojego rzędu
      if (rzad === (f.k === 'w' ? 1 : 6) && !s.pola[jeden + 8 * kier]) wynik.push(jeden + 8 * kier)
    }
    for (const x of [-1, 1]) {
      const p = przesun(z, [x, kier])
      if (p >= 0 && (s.pola[p] ? s.pola[p]!.k !== f.k : p === s.przelot && s.pola[p - 8 * kier]?.k !== f.k)) wynik.push(p)
    }
    return wynik
  }
  const wynik = zasieg(s.pola, z, f)
  if (f.t === 'k') {
    const rywal = inny(f.k)
    const wolne = (...p: number[]) => p.every((i) => !s.pola[i])
    const bezpieczne = (...p: number[]) => p.every((i) => !atakowane(s.pola, i, rywal))
    if (s.roszady.includes(f.k === 'w' ? 'K' : 'k') && wolne(z + 1, z + 2) && bezpieczne(z, z + 1)) wynik.push(z + 2)
    if (s.roszady.includes(f.k === 'w' ? 'Q' : 'q') && wolne(z - 1, z - 2, z - 3) && bezpieczne(z, z - 1)) wynik.push(z - 2)
  }
  return wynik
}

/** Legalne pola docelowe figury z pola `z` (nazwy pól). */
export function cele(s: Stan2, z: string): string[] {
  const i = numer(z)
  if (s.pola[i]?.k !== s.tura) return []
  return kandydaci(s, i).filter((na) => !wSzachu(zastosuj(s, i, na).stan, s.tura)).map(nazwaPola)
}

export function czyPromocja(s: Stan2, z: string, na: string) {
  const f = s.pola[numer(z)]
  return !!f && jakPionek(f) && ostatniRzad(numer(na), f.k)
}

/** na co może awansować pionek; litery postaci są wielkie, w zapisie ruchu małe */
export const PROMOCJE = ['q', 'r', 'b', 'n', 'M', 'D', 'A', 'C'] as const

const saRuchy = (s: Stan2) => s.pola.some((f, i) => f?.k === s.tura && cele(s, nazwaPola(i)).length > 0)

const LITERY: Partial<Record<Typ, string>> = { n: 'N', b: 'B', r: 'R', q: 'Q', k: 'K' }

/** Legalny ruch w zapisie UCI (przy awansie piąty znak: qrbn albo mdac); null, gdy nie wolno go zagrać. */
export function wykonajRuch(s: Stan2, uci: string): { stan: Stan2; ruch: Ruch } | null {
  const z = uci.slice(0, 2), na = uci.slice(2, 4), znak = uci[4]
  if (!/^([a-h][1-8]){2}[qrbnmdac]?$/.test(uci) || !cele(s, z).includes(na)) return null
  if (!!znak !== czyPromocja(s, z, na)) return null
  const promocja = znak && ('mdac'.includes(znak) ? znak.toUpperCase() : znak)
  const i = numer(z), j = numer(na)
  const f = s.pola[i]!
  const wynik = zastosuj(s, i, j, promocja)
  let { stan } = wynik
  const ujawnione = wynik.zabite.filter((x) => x.ukryta).map((x) => ujawnienie(x, true))

  // ruch, którego przebranie nie umie (albo awans lub odepchnięcie), zdradza figurę
  const widok = widziane(s.pola, inny(f.k))
  const wydalSie = f.ukryta && (wynik.pchniete || !!znak || !kandydaci({ ...s, pola: widok }, i).includes(j))
  const pola = stan.pola.map((x, p) => {
    if (!x?.ukryta) return x
    const zdradzona = (p === j && wydalSie) || (x.ukryta === 'p' && (Math.floor(p / 8) === 0 || Math.floor(p / 8) === 7))
    if (!zdradzona) return x
    ujawnione.push(ujawnienie(x))
    return { ...x, ukryta: undefined }
  })
  stan = { ...stan, pola, historia: [...stan.historia.slice(0, -1), klucz({ ...stan, pola })] }
  const odsloniete = odslon(stan)
  stan = odsloniete.stan
  ujawnione.push(...odsloniete.ujawnione)

  // zapis widzą obie strony, więc ukryta figura podpisuje się jak przebranie
  const nadal = !wydalSie && f.ukryta && stan.pola[j]?.ukryta
  const typ = nadal || f.t
  const bicie = wynik.zbite.length > 0
  const litera = (t: Typ) => LITERY[t] ?? POSTACIE[t as Postac]?.skrot ?? ''
  let zapis = f.t === 'k' && Math.abs(j - i) === 2 ? (na[0] === 'g' ? 'O-O' : 'O-O-O')
    : (litera(znak ? 'p' : typ) || (bicie ? z[0] : '')) + (bicie ? 'x' : '') + na
  if (promocja) zapis += '=' + litera(promocja as Typ)
  if (wSzachu(stan)) zapis += saRuchy(stan) ? '+' : '#'
  return { stan, ruch: { uci, zapis, zbite: wynik.zbite, ujawnione } }
}

/** Czy tymi figurami (bez królów) da się jeszcze kogoś zamatować. Przybliżenie: jedna lekka figura albo same barany nie matują. */
function moznaMatowac(figury: Figura[]): boolean {
  if (figury.some((f) => !['n', 'b', 'A'].includes(f.t))) return true
  return figury.length >= 2 && figury.some((f) => f.t !== 'A')
}

export function koniec2(s: Stan2): { wynik: '1-0' | '0-1' | '1/2-1/2'; powod: string } | null {
  if (!saRuchy(s)) return wSzachu(s) ? { wynik: s.tura === 'w' ? '0-1' : '1-0', powod: 'mat' } : { wynik: '1/2-1/2', powod: 'pat' }
  if (!moznaMatowac(s.pola.filter((f): f is Figura => !!f && f.t !== 'k'))) return { wynik: '1/2-1/2', powod: 'za mało materiału' }
  const teraz = klucz(s)
  if (s.historia.filter((x) => x === teraz).length >= 3) return { wynik: '1/2-1/2', powod: 'trzykrotne powtórzenie' }
  if (s.bezBicia >= 100) return { wynik: '1/2-1/2', powod: 'zasada 50 ruchów' }
  return null
}

/** Czy `kolor` ma czym wygrać na czas. */
export const maCzymMatowac = (s: Stan2, kolor: Kolor) => moznaMatowac(s.pola.filter((f): f is Figura => !!f && f.k === kolor && f.t !== 'k'))

export interface Przebieg { stan: Stan2; ruchy: Ruch[] }

/** Odtwarza partię od ustawienia początkowego. Rzuca na nielegalnym ruchu. */
export function odtworz2(ziarno: string, uci: string[]): Przebieg {
  let stan = start(losuj(ziarno))
  const ruchy: Ruch[] = []
  for (const u of uci) {
    const w = wykonajRuch(stan, u)
    if (!w) throw new Error(`Nielegalny ruch ${u}`)
    stan = w.stan
    ruchy.push(w.ruch)
  }
  return { stan, ruchy }
}
