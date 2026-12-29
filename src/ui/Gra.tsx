import { useEffect, useMemo, useRef, useState } from 'react'
import { nazwaDebiutu } from '../logika/ksiazka'
import { czasMyslenia, MAKS_CZEKANIE, stylCzasu } from '../logika/myslenie'
import { naCp, NAZWY, PAUZUJACE, ZATRZYMUJACE, type Wynik } from '../logika/ocena'
import { bezOceny, botPrzyjmujeRemis, cofnijDoGracza, dodajRuch, doPgn, moznaCofnac, pozycja, szacunekChessCom, tyknij, wynikPartii, type Partia } from '../logika/partia'
import type { LepszyRuch } from '../logika/podsumowanie'
import { RUTYNA } from '../logika/plan'
import { zaliczDzien } from '../logika/postep'
import { legalny } from '../logika/premove'
import { ocenRuch, odwroc, WEZLY_PRZED, type Ocena } from '../logika/sedzia'
import { BONUS_MS, kolorRywala, propozycjaRywala, rewanz as rewanzZnajomych } from '../logika/znajomi'
import { useZnajomy } from './useZnajomy'
import { Czat } from './Czat'
import { celStrzalki, useKlawisze } from './klawiatura'
import { koniec, odtworz, wykonaj, type Pozycja } from '../logika/szachy'
import { usunPartie, zapiszBladPartii, zapiszPartie } from '../logika/zapis'
import { napisCzasu, nowyZegar, uplyw } from '../logika/zegar'
import type { OdpowiedzBota } from '../silniki/przegladarka'
import { graj as dzwiek } from './dzwieki'
import { powiedz } from './NaSlepo'
import { poPolsku, slownie, zWpisu } from '../logika/naslepo'
import { PasekPrzewagi } from './PasekPrzewagi'
import { Plansza, type Strzalka } from './Plansza'
import { Teoria } from './Teoria'
import { Podsumowanie } from './Podsumowanie'
import { EloNaZywo, useEloNaZywo } from './Elo'
import { useOpcje } from './Ustawienia'
import { Figura, Ikona } from './Ikona'
import { ELO_GRACZA, KOLORY, Naglowek, strzalka, TytulPanelu, Wyjasnienie, Zbite, ladujeBota, useAnaliza, useOcenyPoPartii, useWskazowki, type Silniki } from './wspolne'
import { Znaczek } from './Znaczek'

/** czeka: po słabym ruchu bot stoi; analiza: "Pokaż dlaczego" */
type Widok = 'gra' | 'czeka' | 'analiza'

/** Boczna linia: ruchy grane za obie strony od ruchu nr `od` partii. Nie trafia do partii. */
interface Analiza { od: number; ruchy: { uci: string; ocena?: Ocena }[]; zagrany?: LepszyRuch }

export function eksportuj(p: Partia) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([doPgn(p)], { type: 'application/x-chess-pgn' }))
  a.download = `partia-${p.data.slice(0, 16).replaceAll(':', '-')}.pgn`
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

/** Nowa partia z tymi samymi ustawieniami. */
export const rewanz = (p: Partia): Partia => ({
  id: crypto.randomUUID(), data: new Date().toISOString(), kolorGracza: p.kolorGracza, eloBota: p.eloBota, ruchy: [],
  zegar: p.zegar && nowyZegar(p.zegar.minuty, p.zegar.dodatek), sprawdzian: p.sprawdzian, nauka: p.nauka, naslepo: p.naslepo && { podglady: 0 },
})

interface Props { s: Silniki; poczatek: Partia; onMenu: () => void; onRewanz: (p: Partia) => void; onAnaliza: (p: Partia) => void; onNauka: () => void }

export function Gra({ s, poczatek, onMenu, onRewanz, onAnaliza, onNauka }: Props) {
  const { opcje, otworz } = useOpcje()
  const [partia, setPartia] = useState(poczatek)
  const [blad, setBlad] = useState('')
  const [widok, setWidok] = useState<Widok>('gra')
  const [ocenia, setOcenia] = useState(false)
  const [czasOceny, setCzasOceny] = useState<number | null>(null)
  const [analiza, setAnaliza] = useState<Analiza | null>(null)
  const [podpowiedz, setPodpowiedz] = useState<{ ruchow: number; uci: string | null } | null>(null)
  const [zAnalizy, setZAnalizy] = useState<{ ruchow: number; wynik: Wynik } | null>(null)
  const [poddaje, setPoddaje] = useState(-1) // liczba ruchów, przy której kliknięto "Poddaję"
  const [premoves, setPremoves] = useState<string[]>([])
  /** odpowiedź bota liczona już w trakcie oceny ruchu gracza */
  const przygotowana = useRef<{ fen: string; start: number; odpowiedz: Promise<OdpowiedzBota> } | null>(null)
  const sesja = useRef(0) // rośnie przy cofnięciu i zmianie analizy; spóźnione wyniki są ignorowane
  const analizuj = useAnaliza(s.sf)

  const usunieta = useRef(false) // przerwana partia nie może wrócić przy zapisie na wyjściu
  const utrwal = (p: Partia) => {
    if (usunieta.current || (!p.ruchy.length && !p.znajomy)) return
    if (p.znajomy) p = { ...p, znajomy: { ...p.znajomy, zapisano: Date.now() } }
    try { zapiszPartie(localStorage, p) } catch { setBlad('Nie udało się zapisać partii (pełna pamięć przeglądarki?).') }
  }
  const zapisz = (p: Partia) => { setPartia(p); utrwal(p) }
  const zmien = (f: (p: Partia) => Partia) => setPartia((p) => { const po = f(p); if (po !== p) utrwal(po); return po })
  const zmienZnajomego = (co: Partial<NonNullable<Partia['znajomy']>>) => zmien((p) => ({ ...p, znajomy: { ...p.znajomy!, ...co } }))

  const zn = partia.znajomy
  const [przerwana, setPrzerwana] = useState(false)
  const usun = () => { usunieta.current = true; try { usunPartie(localStorage, partia.id) } catch { /* zostanie na liście */ } }
  const lacznosc = useZnajomy(partia, { zmien, rewanz: onRewanz, przerwana: () => { usun(); setPrzerwana(true) }, blad: setBlad })
  /** półruch, przy którym oglądamy starszą pozycję w trwającej partii; null = bieżąca */
  const [podglad, setPodglad] = useState<number | null>(null)
  const [obrocona, setObrocona] = useState(false)
  // na ślepo: chwilowe pokazanie planszy, wpisywany ruch i komunikat o błędnym
  const [podejrzana, setPodejrzana] = useState(false)
  const [wpis, setWpis] = useState('')
  const [zlyRuch, setZlyRuch] = useState(false)
  useEffect(() => {
    if (!podejrzana) return
    const t = setTimeout(() => setPodejrzana(false), 3000)
    return () => clearTimeout(t)
  }, [podejrzana])
  /** remis z botem: liczba ruchów, przy której pytamy (ujemna = odmówił) */
  const [remisBota, setRemisBota] = useState<number | null>(null)

  // zapis przy wyjściu do menu i zamknięciu karty, razem z czasem na zegarze
  const ostatniStan = useRef(partia)
  ostatniStan.current = partia
  useEffect(() => {
    const zachowaj = () => utrwal(ostatniStan.current)
    window.addEventListener('pagehide', zachowaj)
    return () => { window.removeEventListener('pagehide', zachowaj); sesja.current++; zachowaj() }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // zegar zmienia stan 10 razy na sekundę, więc pozycję liczymy tylko po zmianie ruchów
  const stan = useMemo(() => wynikPartii(partia), [partia.ruchy, partia.poddana, partia.poddalRywal, partia.porzucil, partia.remis, partia.naCzas]) // eslint-disable-line react-hooks/exhaustive-deps
  const gra = useMemo(() => odtworz(pozycja(partia)), [partia.ruchy]) // eslint-disable-line react-hooks/exhaustive-deps
  // ze znajomym ocena liczy się w tle i nie blokuje ruchu
  const ruchGracza = !stan && !przerwana && widok === 'gra' && gra.turn() === partia.kolorGracza && (zn ? !!zn.jest : !ocenia)
  const ruchBota = !zn && s.botGotowy && !stan && widok === 'gra' && !ocenia && gra.turn() !== partia.kolorGracza
  const ileRuchow = partia.ruchy.length
  /** partia bez podpowiedzi: do końca nic nie oceniamy, potem oceny ruchów gracza liczą się po kolei */
  const bezPomocy = !!partia.sprawdzian && !stan
  const doOceny = useMemo(() => (partia.sprawdzian ? bezOceny(partia) : 0), [partia.ruchy, !!stan]) // eslint-disable-line react-hooks/exhaustive-deps
  useOcenyPoPartii(s.sf, s.ksiazka, doOceny ? partia : undefined, (i, ocena) => {
    setPartia((p) => { const po = { ...p, ruchy: p.ruchy.map((r, j) => (j === i ? { ...r, ocena } : r)) }; utrwal(po); return po })
    try { zapiszBladPartii(localStorage, partia, i, ocena) } catch { setBlad('Nie udało się zapisać błędu do powtórek (pełna pamięć przeglądarki?).') }
  })

  // Zegar idzie tylko, gdy gracz albo bot ma ruch w partii. Ocena i decyzja po błędzie go zatrzymują.
  const stronaZegara = partia.zegar && ileRuchow > 0 && (zn ? zn.jest && !stan && !przerwana : ruchGracza || ruchBota) ? gra.turn() : null
  useEffect(() => {
    if (!stronaZegara) return
    let ostatnio = performance.now()
    const tik = () => {
      const teraz = performance.now()
      const ms = teraz - ostatnio
      ostatnio = teraz
      // o końcu czasu rywala decyduje jego urządzenie; u nas jego zegar tylko odlicza
      setPartia((p) => (p.znajomy && p.zegar && stronaZegara !== p.kolorGracza ? { ...p, zegar: uplyw(p.zegar, stronaZegara, ms) } : tyknij(p, stronaZegara, ms)))
    }
    const t = setInterval(tik, 100)
    return () => { clearInterval(t); tik() }
  }, [stronaZegara])

  useEffect(() => { if (partia.naCzas) utrwal(partia) }, [partia.naCzas]) // eslint-disable-line react-hooks/exhaustive-deps

  // po powrocie do partii ze znajomym czas płynął też wtedy, gdy strona była zamknięta
  useEffect(() => {
    const od = poczatek.znajomy?.zapisano
    if (!od || !poczatek.znajomy!.jest || !poczatek.zegar || !poczatek.ruchy.length || stan || gra.turn() !== poczatek.kolorGracza) return
    zmien((p) => (p === poczatek ? tyknij(p, p.kolorGracza, Date.now() - od) : p))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // ze znajomym każdy ruch obu stron ocenia się po kolei w tle
  const liczy = useRef(false)
  const zywy = useRef(true)
  useEffect(() => () => { zywy.current = false }, [])
  useEffect(() => {
    zywy.current = true
    if (!zn || liczy.current) return
    liczy.current = true
    const policzone = new Map<number, Ocena>()
    void (async () => {
      for (;;) {
        const p = ostatniStan.current
        const i = p.ruchy.findIndex((r, j) => !r.ocena && !policzone.has(j))
        if (i < 0 || !zywy.current) return
        const ruchy = p.ruchy.map((r) => r.uci)
        const poprzednieE = (policzone.get(i - 2) ?? p.ruchy[i - 2]?.ocena)?.eZagrany ?? null
        const ocena = await ocenRuch(s.sf, s.ksiazka, { ruchy: ruchy.slice(0, i) }, ruchy[i], undefined, poprzednieE)
        if (!zywy.current) return
        policzone.set(i, ocena)
        zmien((x) => ({ ...x, ruchy: x.ruchy.map((r, j) => (j === i ? { ...r, ocena } : r)) }))
        if ((i % 2 === 0 ? 'w' : 'b') === p.kolorGracza) {
          try { zapiszBladPartii(localStorage, p, i, ocena) } catch { setBlad('Nie udało się zapisać błędu do powtórek (pełna pamięć przeglądarki?).') }
        }
      }
    })().catch((e) => setBlad(String(e))).finally(() => { liczy.current = false })
  }, [ileRuchow]) // eslint-disable-line react-hooks/exhaustive-deps
  const czekaNaOceny = !!zn && partia.ruchy.some((r) => !r.ocena)

  // analiza zawczasu, gdy gracz jeszcze myśli
  useEffect(() => { 
    if (!ruchGracza || partia.sprawdzian || zn) return
    let aktualne = true
    analizuj(pozycja(partia)).then(([l]) => {
      if (aktualne && l) setZAnalizy({ ruchow: ileRuchow, wynik: partia.kolorGracza === 'w' ? l : odwroc(l) })
    }, (e) => setBlad(String(e)))
    return () => { aktualne = false }
  }, [ruchGracza, ileRuchow]) // eslint-disable-line react-hooks/exhaustive-deps

  // ruch bota
  useEffect(() => {
    if (!ruchBota) return
    let aktualny = true
    const fen = gra.fen()
    const p = przygotowana.current?.fen === fen ? przygotowana.current : { start: performance.now(), odpowiedz: s.bot.ruch(fen, partia.eloBota, ELO_GRACZA) }
    const poczatekTury = performance.now()
    void (async () => {
      const { uci, rozklad } = await p.odpowiedz
      const z = partia.zegar
      const namysl = czasMyslenia({ rozklad, polruch: ileRuchow, pozostalo: z ? z[gra.turn()] : null, dodatek: z?.dodatek ?? 0, tempo: opcje.tempoBota, start: z && z.minuty * 60_000, styl: stylCzasu(partia.id) })
      // liczymy od ruchu gracza, ale zostawiamy chwilę na zobaczenie oceny
      const teraz = performance.now()
      // z zegarem cały namysł idzie z czasu bota; bez zegara liczymy od ruchu gracza i zostawiamy chwilę na ocenę
      const doKonca = z ? namysl - (teraz - poczatekTury) : Math.max(namysl - (teraz - p.start), Math.min(namysl, 250) - (teraz - poczatekTury))
      await s.bot.czekaj(Math.max(0, Math.min(doKonca, MAKS_CZEKANIE - (teraz - p.start))))
      if (!aktualny) return
      setPartia((x) => {
        if (x.ruchy.length !== ileRuchow || wynikPartii(x)) return x
        // gdy limit czekania uciął namysł, resztę i tak płaci zegar bota
        const zaplacone = x.zegar ? tyknij(x, gra.turn(), Math.max(0, namysl - (performance.now() - poczatekTury))) : x
        const po = zaplacone.naCzas ? zaplacone : dodajRuch(zaplacone, uci)
        utrwal(po)
        return po
      })
    })().catch((e) => { if (aktualny) setBlad(String(e)) })
    return () => { aktualny = false }
  }, [ruchBota, ileRuchow]) // eslint-disable-line react-hooks/exhaustive-deps

  // liczone też przy wyłączonym liczniku, żeby podsumowanie było od razu
  const zywe = useEloNaZywo(s, partia, !ocenia)

  // premove: pierwszy zaplanowany ruch, gdy tylko przyjdzie kolej gracza
  useEffect(() => {
    if (!premoves.length) return
    if (stan || widok !== 'gra') return setPremoves([])
    if (!ruchGracza) return
    if (!legalny(gra.fen(), premoves[0])) return setPremoves([])
    setPremoves(premoves.slice(1))
    void zagraj(premoves[0])
  }, [ruchGracza, widok, !!stan, premoves]) // eslint-disable-line react-hooks/exhaustive-deps

  // dźwięki końca i kończącego się czasu
  const bylKoniec = useRef(!!stan)
  const [wygrana, setWygrana] = useState(0) // rośnie, gdy gracz właśnie wygrał: konfetti
  useEffect(() => {
    if (stan && !bylKoniec.current) {
      dzwiek('koniec', 0.25)
      if (stan.wynik === (partia.kolorGracza === 'w' ? '1-0' : '0-1')) setWygrana((n) => n + 1)
    }
    bylKoniec.current = !!stan
  }, [!!stan]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!poczatek.ruchy.length) dzwiek('start') }, []) // eslint-disable-line react-hooks/exhaustive-deps
  const maloCzasu = !!partia.zegar && partia.zegar[partia.kolorGracza] < Math.min(20_000, partia.zegar.minuty * 6000)
  useEffect(() => { if (maloCzasu && !stan) dzwiek('czas') }, [maloCzasu]) // eslint-disable-line react-hooks/exhaustive-deps

  const tytul = zn ? 'Partia ze znajomym' : partia.naslepo ? 'Na ślepo z botem' : 'Partia z botem'
  // tytuł karty mówi, czyja kolej, gdy patrzysz na inną
  useEffect(() => {
    document.title = stan ? 'Koniec partii' : ruchGracza ? '● Twój ruch' : tytul
    return () => { document.title = 'Trener szachowy' }
  }, [!!stan, ruchGracza]) // eslint-disable-line react-hooks/exhaustive-deps

  const linia = (a: Analiza): Pozycja => ({ ruchy: [...pozycja(partia, a.od).ruchy, ...a.ruchy.map((r) => r.uci)] })

  async function zagraj(uci: string) {
    if (analiza) return zagrajWAnalizie(uci)
    if (!ruchGracza) return
    if (partia.sprawdzian || zn) {
      setPartia((p) => { const po = dodajRuch(p, uci); utrwal(po); return po })
      try { zaliczDzien(localStorage) } catch { /* pełna pamięć: partia ma iść dalej */ }
      return
    }
    const moja = ++sesja.current
    const start = performance.now()
    const przedRuchem = pozycja(partia)
    const poprzednieE = [...partia.ruchy].reverse().find((r) => r.ocena)?.ocena?.eZagrany ?? null
    const linie = analizuj(przedRuchem)
    const wspomagany = podpowiedz?.ruchow === ileRuchow && podpowiedz.uci ? true : undefined
    const bez = dodajRuch(partia, uci)
    const graPo = odtworz(pozycja(bez))
    // bot myśli już w trakcie oceny, żeby nie czekać dwa razy
    przygotowana.current = koniec(graPo) || !s.botGotowy ? null
      : { fen: graPo.fen(), start, odpowiedz: s.bot.ruch(graPo.fen(), partia.eloBota, ELO_GRACZA) }
    przygotowana.current?.odpowiedz.catch(() => {})
    setOcenia(true)
    setPodpowiedz(null)
    setPartia((p) => { const po = dodajRuch(p, uci); utrwal(po); return po })
    let ocena: Ocena
    try {
      ocena = await ocenRuch(s.sf, s.ksiazka, przedRuchem, uci, linie, poprzednieE)
    } catch (e) {
      setBlad(String(e))
      setOcenia(false)
      return
    }
    if (moja !== sesja.current) return
    setCzasOceny(Math.round(performance.now() - start))
    // zegar mógł tyknąć po `bez`, więc ocenę dopisujemy do aktualnego stanu
    setPartia((p) => {
      const po = { ...p, ruchy: [...p.ruchy.slice(0, -1), { ...p.ruchy.at(-1)!, ocena, wspomagany }] }
      utrwal(po)
      return po
    })
    if (ZATRZYMUJACE.includes(ocena.etykieta)) {
      if (opcje.zatrzymuj && PAUZUJACE.includes(ocena.etykieta) && !koniec(graPo)) setWidok('czeka')
      try { zapiszBladPartii(localStorage, bez, ileRuchow, ocena) } catch { setBlad('Nie udało się zapisać błędu do powtórek (pełna pamięć przeglądarki?).') }
    }
    setOcenia(false)
    try { zaliczDzien(localStorage) } catch { /* pełna pamięć: partia ma iść dalej */ }
  }

  async function zagrajWAnalizie(uci: string) {
    if (!analiza || ocenia) return
    const moja = ++sesja.current
    const teraz = linia(analiza)
    const bez: Analiza = { ...analiza, ruchy: [...analiza.ruchy, { uci }] }
    setAnaliza(bez)
    setOcenia(true)
    // szansa strony na ruchu po jej poprzednim posunięciu, do wykrycia przeoczenia
    const poprzednieE = analiza.ruchy.at(-2)?.ocena?.eZagrany ?? null
    try {
      const ocena = await ocenRuch(s.sf, s.ksiazka, teraz, uci, analizuj(teraz), poprzednieE)
      if (moja !== sesja.current) return
      setAnaliza({ ...bez, ruchy: [...analiza.ruchy, { uci, ocena }] })
    } catch (e) {
      setBlad(String(e))
    }
    setOcenia(false)
  }

  function ustawAnalize(a: Analiza | null, w: Widok) {
    sesja.current++
    setOcenia(false)
    setAnaliza(a)
    setWidok(w)
  }

  function cofnij() {
    setPodpowiedz(null)
    setPremoves([])
    ustawAnalize(null, 'gra')
    zapisz(cofnijDoGracza(partia))
  }

  async function pokazPodpowiedz() {
    if (!ruchGracza) return
    const moja = sesja.current
    setPodpowiedz({ ruchow: ileRuchow, uci: null })
    try {
      const linie = await analizuj(pozycja(partia))
      if (moja === sesja.current) setPodpowiedz({ ruchow: ileRuchow, uci: linie[0].pv[0] })
    } catch (e) {
      setPodpowiedz(null)
      setBlad(String(e))
    }
  }

  /** przerwać można, dopóki gracz (a ze znajomym: obie strony) nie zrobił ruchu */
  const mozePrzerwac = zn ? ileRuchow < 2 : !moznaCofnac(partia)
  function przerwij() {
    lacznosc.przerwij()
    usun()
    onMenu()
  }

  async function zaproponujRemis() {
    if (zn) return zmienZnajomego({ proponuje: ileRuchow })
    setRemisBota(ileRuchow)
    try {
      const [l] = await s.sf.analizuj(pozycja(partia), { wezly: WEZLY_PRZED, warianty: 1, maxMs: 1900 })
      if (ostatniStan.current.ruchy.length !== ileRuchow) return setRemisBota(null)
      // ocena jest z perspektywy strony na ruchu, czyli gracza
      if (botPrzyjmujeRemis(-naCp(l), ileRuchow)) zmien((p) => (wynikPartii(p) ? p : { ...p, remis: true }))
      else setRemisBota(-ileRuchow - 1)
    } catch (e) {
      setRemisBota(null)
      setBlad(String(e))
    }
  }
  const odpowiedzNaRemis = (tak: boolean) => {
    const n = propozycjaRywala(partia)
    if (n === null) return
    zmien((p) => ({ ...p, remis: tak || undefined, znajomy: { ...p.znajomy!, ...(tak ? { przyjalem: n } : { odrzucilem: n }) } }))
  }
  const propozycja = zn ? propozycjaRywala(partia) : null
  useEffect(() => { if (propozycja !== null) dzwiek('premove') }, [propozycja])
  const ileWiadomosci = zn?.czat.filter((w) => !w.moja).length ?? 0
  const bylo = useRef(ileWiadomosci)
  useEffect(() => { if (ileWiadomosci > bylo.current) dzwiek('premove'); bylo.current = ileWiadomosci }, [ileWiadomosci])

  const rywalKolor = kolorRywala(partia.kolorGracza)
  const mozeWygrac = !!zn?.jest && !stan && !przerwana && lacznosc.siec && (lacznosc.nieobecny >= 60 || (lacznosc.nieobecny > 0 && partia.zegar?.[rywalKolor] === 0))
  const rewanzZnajomego = () => {
    if (zn!.rywalRewanz) return onRewanz(rewanzZnajomych(partia))
    zmienZnajomego({ rewanz: true })
  }

  // ostatni oceniony ruch partii
  const nrOceny = partia.ruchy.findLastIndex((r) => r.ocena)
  const oceniony = nrOceny >= 0 ? partia.ruchy[nrOceny] : null
  const ostatni = partia.ruchy.at(-1)
  const san = (p: Pozycja, uci: string) => wykonaj(odtworz(p), uci).san

  // co widać na planszy: partia, jej starsza pozycja albo boczna linia
  const ogladany = analiza || podglad === null || podglad >= ileRuchow ? null : podglad
  const widoczna: Pozycja = analiza ? linia(analiza) : pozycja(partia, ogladany ?? ileRuchow)
  useEffect(() => setPodglad(null), [ileRuchow, !!stan])
  const graWidoczna = useMemo(() => odtworz(widoczna), [widoczna.ruchy.join(' ')]) // eslint-disable-line react-hooks/exhaustive-deps
  const koniecLinii = analiza && koniec(graWidoczna)
  const wskazowki = useWskazowki(s, analizuj, analiza && !ocenia ? widoczna : null)
  // przegląd: w tej pozycji gracz zagrał w partii `zagrany`
  const zagrany = analiza && !analiza.ruchy.length ? analiza.zagrany ?? (partia.ruchy[analiza.od]?.ocena ? partia.ruchy[analiza.od] : null) : null
  const lepszy = zagrany?.ocena && zagrany.ocena.najlepszyRuch !== zagrany.uci ? zagrany.ocena.najlepszyRuch : null
  const najlepszy = analiza ? lepszy ?? wskazowki.najlepszy : null
  const aktualnaPodpowiedz = !analiza && podpowiedz?.ruchow === ileRuchow && ruchGracza ? podpowiedz : null

  const strzalki: Strzalka[] = []
  if (zagrany?.ocena && ZATRZYMUJACE.includes(zagrany.ocena.etykieta)) strzalki.push(strzalka(zagrany.uci, KOLORY.zle))
  if (najlepszy) strzalki.push(strzalka(najlepszy, KOLORY.najlepszy))
  if (analiza && !ocenia && wskazowki.ludzki && wskazowki.ludzki.uci.slice(0, 4) !== najlepszy?.slice(0, 4) && wskazowki.ludzki.uci !== (strzalki[0]?.color === KOLORY.zle ? zagrany?.uci : ''))
    strzalki.push(strzalka(wskazowki.ludzki.uci, KOLORY.ludzki))
  if (aktualnaPodpowiedz?.uci) strzalki.push(strzalka(aktualnaPodpowiedz.uci, KOLORY.najlepszy))

  const ostatniAnalizy = analiza?.ruchy.at(-1)
  const pokazywany = analiza
    ? (ostatniAnalizy ? { ocena: ostatniAnalizy.ocena, san: san({ ruchy: widoczna.ruchy.slice(0, -1) }, ostatniAnalizy.uci) } : !zagrany && partia.ruchy[analiza.od - 1]?.ocena ? partia.ruchy[analiza.od - 1] : null)
    : (oceniony ? { ocena: oceniony.ocena, san: oceniony.san } : null)
  // pasek: koniec partii, potem analiza bieżącej pozycji (także po ruchu bota), na końcu ostatnia ocena
  const naKoniec: Wynik | null = !stan ? null : stan.wynik === '1/2-1/2' ? { cp: 0 } : stan.powod === 'mat' ? { mate: stan.wynik === '1-0' ? 1 : -1 } : null
  const wynikBialych: Wynik = (!analiza && (naKoniec ?? (zAnalizy?.ruchow === ileRuchow ? zAnalizy.wynik : null))) || ((analiza ? ostatniAnalizy?.ocena?.dlaBialych ?? partia.ruchy.slice(0, analiza.od).findLast((r) => r.ocena)?.ocena?.dlaBialych : oceniony?.ocena?.dlaBialych) ?? { cp: 20 })

  const znaczek = analiza
    ? (!ostatniAnalizy && pokazywany?.ocena && widoczna.ruchy.length ? { pole: widoczna.ruchy.at(-1)!.slice(2, 4), etykieta: pokazywany.ocena.etykieta } : ostatniAnalizy?.ocena ? { pole: ostatniAnalizy.uci.slice(2, 4), etykieta: ostatniAnalizy.ocena.etykieta } : undefined)
    : (oceniony?.ocena && nrOceny >= ileRuchow - 2 && (nrOceny === ileRuchow - 1 || ostatni!.uci.slice(2, 4) !== oceniony.uci.slice(2, 4))
      ? { pole: oceniony.uci.slice(2, 4), etykieta: oceniony.ocena.etykieta } : undefined)

  // niedokładność nie zatrzymuje partii, więc ją podkreślamy, dopóki to świeży ruch
  const swiezy = !analiza && !!oceniony?.ocena && nrOceny >= ileRuchow - 2
  const slaby = swiezy && widok === 'gra' && oceniony!.ocena!.etykieta === 'niedokladnosc'
  const podkreslone = swiezy && oceniony!.ocena!.etykieta === 'niedokladnosc' ? oceniony!.uci : undefined

  /** przejście po partii w przeglądzie */
  const skocz = (od: number) => ustawAnalize({ od: Math.max(0, Math.min(ileRuchow, od)), ruchy: [] }, 'analiza')
  const mozeSkakac = !ocenia && !doOceny && !czekaNaOceny && (!!stan || !!analiza)
  /** przewijanie wstecz w trwającej partii: tylko oglądanie */
  const mozePodgladac = !mozeSkakac && !analiza && ileRuchow > 0
  const podejrzyj = (n: number) => { setPremoves([]); setPodglad(n >= ileRuchow ? null : Math.max(0, n)) }
  useKlawisze((e) => {
    if (e.key === 'x') { setObrocona((o) => !o); return true }
    const cel = celStrzalki(e.key, mozePodgladac ? ogladany ?? ileRuchow : analiza?.od ?? ileRuchow, ileRuchow)
    if (cel === null || (!mozePodgladac && !mozeSkakac)) return false
    if (mozePodgladac && partia.naslepo) return false
    if (mozePodgladac) podejrzyj(cel)
    // z bocznej linii w analizie: w lewo o ruch, w prawo nie ma dokąd
    else if (analiza?.ruchy.length && e.key === 'ArrowLeft') ustawAnalize({ ...analiza, ruchy: analiza.ruchy.slice(0, -1) }, 'analiza')
    else if ((analiza || e.key === 'ArrowLeft' || e.key === 'ArrowUp') && !(analiza?.ruchy.length && e.key === 'ArrowRight')) skocz(cel)
    return true
  })

  // lista pokazuje zawsze ostatni (albo przeglądany) ruch
  const listaRuchow = useRef<HTMLOListElement>(null)
  const widocznyRuch = analiza ? analiza.od : ileRuchow
  useEffect(() => {
    const l = listaRuchow.current
    const w = l?.children[Math.max(0, Math.ceil(widocznyRuch / 2) - 1)] as HTMLElement | undefined
    if (l && w) l.scrollTop = w.offsetTop - l.offsetTop - l.clientHeight + w.offsetHeight * 2
  }, [widocznyRuch, widok])

  const pary = []
  for (let i = 0; i < ileRuchow; i += 2) pary.push(i)

  // po partii i w analizie figury wracają
  const slepa = !!partia.naslepo && !stan && !analiza && !podejrzana
  /** ostatni ruch bota w tej partii; na ślepo trzeba go usłyszeć i przeczytać */
  const ruchRywala = useMemo(() => {
    const i = ileRuchow - 1
    if (!partia.naslepo || i < 0 || (i % 2 === 0 ? 'w' : 'b') === partia.kolorGracza) return null
    const m = wykonaj(odtworz(pozycja(partia, i)), partia.ruchy[i].uci)
    return { zapis: poPolsku(m.san), slowa: slownie(m) }
  }, [partia.ruchy]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (ruchRywala) powiedz(ruchRywala.slowa) }, [ruchRywala?.slowa, ileRuchow]) // eslint-disable-line react-hooks/exhaustive-deps
  function pokazPlansze() {
    setPodejrzana(true)
    zmien((p) => ({ ...p, naslepo: { podglady: p.naslepo!.podglady + 1 } }))
  }
  function wpisz(e: React.FormEvent) {
    e.preventDefault()
    const uci = ruchGracza ? zWpisu(gra.fen(), wpis) : null
    setZlyRuch(!uci)
    if (!uci) return
    setWpis('')
    void zagraj(uci)
  }

  const gracz = (strona: 'w' | 'b') => {
    const ja = strona === partia.kolorGracza
    return (
      <div className="gracz">
        <span className={`awatar ${strona}`}><Figura kod={strona + (ja ? 'P' : 'N')} /></span>
        <div>
          <b>{ja ? 'Ty' : zn ? <>Znajomy {zn.jest && !stan && lacznosc.nieobecny > 0 && <small>rozłączony od {lacznosc.nieobecny} s</small>}</> : <>Bot Maia-3 <small title="Szacunek w skali chess.com">ok. {szacunekChessCom(partia.eloBota)}</small></>}</b>
          {!slepa && <Zbite fen={graWidoczna.fen()} strona={strona} />}
        </div>
        {ja && opcje.licznikElo && !stan && !bezPomocy && <EloNaZywo stan={zywe} />}
        {!ja && zn?.jest && partia.zegar && !stan && (
          <button className="bonus" title="Dodaj znajomemu 15 sekund" onClick={() => zmien((p) => ({ ...p, zegar: { ...p.zegar!, [strona]: p.zegar![strona] + BONUS_MS }, znajomy: { ...p.znajomy!, dalem: p.znajomy!.dalem + 1 } }))}>+15 s</button>
        )}
        {partia.zegar && <span className={`zegar${stronaZegara === strona ? ' idzie' : ''}`} data-strona={strona}>{napisCzasu(partia.zegar[strona])}</span>}
      </div>
    )
  }

  return (
    <>
      <Naglowek tytul={tytul} onMenu={onMenu}><button onClick={otworz}>Ustawienia</button></Naglowek>
      <main className="gra" data-fen={graWidoczna.fen()} data-kolor={partia.kolorGracza} data-ruch-gracza={ruchGracza} data-widok={widok}
        data-czas={czasOceny ?? ''} data-ruchy={ileRuchow} data-analiza={analiza?.ruchy.length ?? ''} data-koniec={stan?.powod ?? ''} data-do-oceny={doOceny} data-podglad={ogladany ?? ''}>
        <div className="srodek">
          {gracz(obrocona ? partia.kolorGracza : rywalKolor)}
          <div className="z-paskiem">
            {bezPomocy ? <span /> : <PasekPrzewagi wynik={wynikBialych} napis={!analiza && naKoniec ? stan!.wynik.replaceAll('1/2', '½') : undefined} odwrocony={(partia.kolorGracza === 'b') !== obrocona} />}
            <Plansza
              fen={graWidoczna.fen()}
              orientacja={(partia.kolorGracza === 'w') !== obrocona ? 'white' : 'black'}
              aktywna={ogladany === null && (ruchGracza || (!!analiza && !ocenia && !koniecLinii))}
              onRuch={(u) => { setZlyRuch(false); void zagraj(u) }}
              slepa={slepa}
              onNielegalny={() => setZlyRuch(true)}
              ostatni={widoczna.ruchy.at(-1)}
              znaczek={ogladany === null ? znaczek : undefined}
              strzalki={ogladany === null && !slepa ? strzalki : []}
              podkreslone={ogladany === null ? podkreslone : undefined}
              reakcja={wygrana ? { typ: 'wygrana', nr: wygrana } : undefined}
              premove={opcje.premove && !partia.naslepo && ogladany === null && widok === 'gra' && !stan && !przerwana
                ? { kolor: partia.kolorGracza, lista: premoves, dodaj: (u) => setPremoves((l) => [...l, u]), wyczysc: () => setPremoves([]) } : undefined}
            />
          </div>
          {gracz(obrocona ? rywalKolor : partia.kolorGracza)}
        </div>
        <aside>
          <TytulPanelu tytul={tytul} />
          {przerwana && <p className="alarm">Znajomy przerwał partię przed rozpoczęciem.</p>}
          {zn && !zn.jest && !przerwana && (
            <div className="zaproszenie">
              <p>Podaj znajomemu ten kod:</p>
              <output data-kod={zn.kod}>{zn.kod}</output>
              <button onClick={() => void navigator.clipboard?.writeText(zn.kod).catch(() => {})}>Kopiuj kod</button>
              <p className="uwaga">{lacznosc.siec ? 'Czekam, aż dołączy. Zostaw tę stronę otwartą.' : 'Łączę z serwerem...'}</p>
            </div>
          )}
          {zn?.jest && !lacznosc.siec && <p className="alarm">Brak połączenia. Ruchy wyślą się, gdy wróci internet.</p>}
          {propozycja !== null && (
            <div className="propozycja" role="alert">
              <p><b>Znajomy proponuje remis.</b></p>
              <div className="przyciski"><button className="glowny" onClick={() => odpowiedzNaRemis(true)}>Przyjmij remis</button><button onClick={() => odpowiedzNaRemis(false)}>Odrzuć</button></div>
            </div>
          )}
          {zn && !stan && zn.proponuje !== undefined && zn.proponuje >= ileRuchow - 1 && <p className="uwaga">{zn.rywalOdrzucil === zn.proponuje ? 'Znajomy odrzucił remis.' : 'Zaproponowałeś remis.'}</p>}
          {!zn && remisBota !== null && !stan && (remisBota >= 0 ? <p className="uwaga">Bot zastanawia się nad remisem...</p> : -remisBota - 1 === ileRuchow && <p className="uwaga">Bot odrzucił propozycję remisu.</p>)}
          {mozeWygrac && (
            <div className="propozycja">
              <p>Znajomy nie odpowiada.</p>
              <button onClick={() => zmien((p) => ({ ...p, porzucil: rywalKolor }))}>Przyjmij wygraną</button>
            </div>
          )}
          {bezPomocy && <p className="uwaga">Bez podpowiedzi. Oceny zobaczysz po partii.</p>}
          <p className="debiut">{nazwaDebiutu(s.ksiazka, widoczna) || 'Debiut: brak nazwy'}</p>
          {blad && <p className="alarm">{blad}</p>}
          {partia.nauka && !stan && (
            <div className="rutyna"><b>Zanim ruszysz</b><ol>{RUTYNA.map((r) => <li key={r}>{r}</li>)}</ol></div>
          )}

          {partia.naslepo && !stan && !analiza && (
            <div className="na-slepo">
              <p className="ruch-bota" aria-live="assertive">{ruchRywala ? <>Bot: <b>{ruchRywala.zapis}</b> <small>{ruchRywala.slowa}</small></> : ' '}</p>
              <form onSubmit={wpisz}>
                <input value={wpis} onChange={(e) => { setWpis(e.target.value); setZlyRuch(false) }} placeholder="Twój ruch, np. Sf3, e4, O-O" aria-label="Twój ruch" autoComplete="off" autoCapitalize="off" spellCheck={false} />
                <button type="submit" disabled={!ruchGracza || !wpis.trim()}>Zagraj</button>
              </form>
              {zlyRuch && <p className="alarm" role="alert">Nie ma takiego ruchu w tej pozycji.</p>}
              <div className="przyciski">
                <button onClick={pokazPlansze} disabled={podejrzana}>Pokaż planszę (3 s)</button>
                {ruchRywala && <button onClick={() => powiedz(ruchRywala.slowa)}>Powtórz ruch bota</button>}
              </div>
            </div>
          )}
          {partia.naslepo && <p className="uwaga">Podejrzenia planszy: {partia.naslepo.podglady}.</p>}

          <div className="werdykt" aria-live="polite">
            {analiza && <p className="tryb">{stan ? 'Przegląd partii. Możesz też ruszać figurami.' : 'Analiza. Grasz za obie strony, partia czeka.'}</p>}
            {zagrany?.ocena && <p className="ocena"><Znaczek etykieta={zagrany.ocena.etykieta} /> W partii: <b>{zagrany.san}</b> ({NAZWY[zagrany.ocena.etykieta].toLowerCase()})</p>}
            {zn && !analiza ? (
              <>
                {partia.ruchy.map((r, i) => ({ r, i })).slice(-2).map(({ r, i }) => (
                  <div key={i} className={r.ocena?.etykieta === 'niedokladnosc' ? 'podkreslona' : undefined}>
                    <p className="ocena">{r.ocena ? <Znaczek etykieta={r.ocena.etykieta} /> : null} {(i % 2 === 0 ? 'w' : 'b') === partia.kolorGracza ? 'Ty' : 'Znajomy'}: <b>{r.san}</b>{r.ocena ? `, ${NAZWY[r.ocena.etykieta].toLowerCase()}` : ', oceniam...'}</p>
                    {/* dopiero po partii: wyjaśnienie zdradza lepszy ruch i odpowiedź, a czytają je obie strony */}
                    {stan && r.ocena && ZATRZYMUJACE.includes(r.ocena.etykieta) && <Wyjasnienie fen={odtworz(pozycja(partia, i)).fen()} uci={r.uci} o={r.ocena} />}
                  </div>
                ))}
                {!stan && zn.jest && <p>{ruchGracza ? 'Twój ruch.' : 'Rusza się znajomy.'}</p>}
              </>
            ) : ocenia ? <p>Oceniam...</p> : pokazywany?.ocena ? (
              <div className={pokazywany.ocena.etykieta === 'niedokladnosc' && !analiza ? 'podkreslona' : undefined}>
                <p className="ocena"><Znaczek etykieta={pokazywany.ocena.etykieta} /> <b>{pokazywany.san}</b>: {NAZWY[pokazywany.ocena.etykieta]}</p>
                {slaby && <Wyjasnienie fen={odtworz(pozycja(partia, nrOceny)).fen()} uci={oceniony!.uci} o={oceniony!.ocena!} />}
                {slaby && !stan && <button onClick={() => ustawAnalize({ od: nrOceny, ruchy: [] }, 'analiza')}>Pokaż lepszy ruch</button>}
              </div>
            ) : <p>{analiza || zn ? '' : ruchGracza ? 'Twój ruch.' : stan ? '' : s.botGotowy ? 'Bot myśli...' : ladujeBota(s.postepBota)}</p>}
            {zagrany?.ocena && lepszy && ZATRZYMUJACE.includes(zagrany.ocena.etykieta) && <Wyjasnienie fen={graWidoczna.fen()} uci={zagrany.uci} o={zagrany.ocena} />}
            {analiza && !analiza.ruchy.length && !zagrany && pokazywany?.ocena && ZATRZYMUJACE.includes(pokazywany.ocena.etykieta) && (
              <Wyjasnienie fen={odtworz(pozycja(partia, analiza.od - 1)).fen()} uci={partia.ruchy[analiza.od - 1].uci} o={pokazywany.ocena} samSkutek />
            )}
            {analiza && !ocenia && (
              <ul className="legenda">
                {lepszy && ZATRZYMUJACE.includes(zagrany!.ocena!.etykieta) && <li>Możesz zagrać lepszy ruch i sprawdzić, co dalej.</li>}
                {najlepszy && <li data-wskazowka="najlepszy"><i style={{ background: KOLORY.najlepszy }} />Najlepszy ruch: <b>{san(widoczna, najlepszy)}</b></li>}
                {wskazowki.ludzki && <li><i style={{ background: KOLORY.ludzki }} />Ludzie najczęściej grają: <b>{wskazowki.ludzki.san}</b> ({Math.round(wskazowki.ludzki.p * 100)}%, wg Maia-3)</li>}
              </ul>
            )}
            {koniecLinii && <p>Ta linia kończy partię: {koniecLinii.wynik} ({koniecLinii.powod}).</p>}
            {aktualnaPodpowiedz && (
              <p className="wskazowka">{aktualnaPodpowiedz.uci ? <>Zagraj <b>{san(pozycja(partia), aktualnaPodpowiedz.uci)}</b> (zielona strzałka).</> : 'Szukam najlepszego ruchu...'}</p>
            )}
            {premoves.length > 0 && <p className="uwaga">Zaplanowane ruchy: {premoves.length}. Prawy przycisk je kasuje.</p>}

            {analiza && stan && (
              <div className="przyciski">
                <button aria-label="Poprzedni ruch" disabled={!analiza.od && !analiza.ruchy.length} onClick={() => (analiza.ruchy.length ? ustawAnalize({ ...analiza, ruchy: analiza.ruchy.slice(0, -1) }, 'analiza') : skocz(analiza.od - 1))}><Ikona nazwa="wstecz" /></button>
                <button aria-label="Następny ruch" disabled={!!analiza.ruchy.length || analiza.od >= ileRuchow} onClick={() => skocz(analiza.od + 1)}><Ikona nazwa="dalej" /></button>
                <button className="glowny" onClick={() => ustawAnalize(null, 'gra')}>Wróć do podsumowania</button>
              </div>
            )}
            {analiza && !stan && (
              <div className="przyciski">
                <button disabled={!analiza.ruchy.length || ocenia} onClick={() => ustawAnalize({ ...analiza, ruchy: analiza.ruchy.slice(0, -1) }, 'analiza')}>Cofnij w analizie</button>
                <button onClick={() => ustawAnalize({ od: nrOceny, ruchy: [] }, 'analiza')}>Pokaż lepszy ruch</button>
                <button onClick={() => ustawAnalize({ od: nrOceny + 1, ruchy: [] }, 'analiza')}>Po moim ruchu</button>
              </div>
            )}
            {widok !== 'gra' && !stan && (
              <div className="przyciski">
                <button className="glowny" onClick={cofnij}>Cofnij i szukaj</button>
                {widok === 'czeka' && <button onClick={() => ustawAnalize({ od: nrOceny + 1, ruchy: [] }, 'analiza')}>Pokaż dlaczego</button>}
                <button onClick={() => ustawAnalize(null, 'gra')}>Graj dalej</button>
              </div>
            )}
            {doOceny > 0 && (
              <>
                <h2>Koniec partii <small>{stan!.wynik}, {stan!.powod}</small></h2>
                <p>Oceniam Twoje ruchy. Zostało: {doOceny}.</p>
                <div className="przyciski">
                  <button onClick={() => onRewanz(rewanz(partia))}>Rewanż</button>
                  <button onClick={onMenu}>Wyjdź do menu</button>
                </div>
                <p className="uwaga">Jeśli wyjdziesz, resztę ocenię, gdy będziesz na stronie „Graj”.</p>
              </>
            )}
            {stan && widok === 'gra' && !ocenia && !doOceny && (
              <>
                <Podsumowanie partia={partia} bot={s.bot} botGotowy={s.botGotowy}
                  zapiszElo={(elo, slad) => setPartia((p) => { const po = { ...p, elo, slad: p.naslepo ? undefined : slad }; utrwal(po); return po })}
                />
                {partia.nauka && <button className="glowny duzy" onClick={onNauka}>Wróć do planu</button>}
                <button className={partia.nauka ? '' : 'glowny duzy'} onClick={() => onAnaliza(partia)}>Analiza partii</button>
                <Teoria sf={s.sf} ksiazka={s.ksiazka} partia={partia} zapisz={(teoria) => setPartia((p) => { const po = { ...p, teoria }; utrwal(po); return po })} />
                <div className="przyciski">
                  {zn ? <button disabled={zn.rewanz && !zn.rywalRewanz} onClick={rewanzZnajomego}>{zn.rywalRewanz ? 'Przyjmij rewanż' : zn.rewanz ? 'Czekam na znajomego...' : 'Rewanż'}</button>
                    : <button onClick={() => onRewanz(rewanz(partia))}>Rewanż</button>}
                  <button onClick={onMenu}>Wyjdź do menu</button>
                </div>
              </>
            )}
            {przerwana && <button className="glowny" onClick={onMenu}>Wyjdź do menu</button>}
          </div>

          {/* lista ruchów to ściągawka, więc na ślepo wraca po partii */}
          <ol className="ruchy" ref={listaRuchow} hidden={!!partia.naslepo && !stan}>
            {pary.map((i) => (
              <li key={i}>
                <i>{i / 2 + 1}.</i>
                {[i, i + 1].map((j) => {
                  const r = partia.ruchy[j]
                  const tresc = r && <>{r.san} {r.ocena && <Znaczek etykieta={r.ocena.etykieta} />}</>
                  const klasa = [r?.ocena?.etykieta === 'niedokladnosc' && 'niedokladny', (analiza ? analiza.od : ogladany) === j + 1 && 'biezacy'].filter(Boolean).join(' ')
                  if (r && (mozeSkakac || mozePodgladac)) return <button key={j} className={klasa} onClick={() => (mozeSkakac ? skocz : podejrzyj)(j + 1)}>{tresc}</button>
                  return <span key={j}>{tresc}</span>
                })}
              </li>
            ))}
          </ol>

          {mozePodgladac && !partia.naslepo && (
            <div className="przewijanie">
              <button aria-label="Na początek" disabled={ogladany === 0} onClick={() => podejrzyj(0)}><Ikona nazwa="poczatek" /></button>
              <button aria-label="Poprzedni ruch" disabled={ogladany === 0} onClick={() => podejrzyj((ogladany ?? ileRuchow) - 1)}><Ikona nazwa="wstecz" /></button>
              <button aria-label="Następny ruch" disabled={ogladany === null} onClick={() => podejrzyj((ogladany ?? ileRuchow) + 1)}><Ikona nazwa="dalej" /></button>
              <button aria-label="Na koniec" disabled={ogladany === null} onClick={() => podejrzyj(ileRuchow)}><Ikona nazwa="koniec" /></button>
            </div>
          )}

          <div className="narzedzia">
            {widok === 'gra' && !partia.sprawdzian && !zn && <button disabled={ocenia || !moznaCofnac(partia)} onClick={cofnij}><Ikona nazwa="cofnij" />Cofnij ruch</button>}
            {widok === 'gra' && !stan && !bezPomocy && !zn && <button disabled={!ruchGracza} onClick={pokazPodpowiedz}><Ikona nazwa="wskazowka" />Wskazówka</button>}
            {!stan && !przerwana && mozePrzerwac && <button onClick={przerwij}><Ikona nazwa="poddaj" />Przerwij</button>}
            {!stan && !przerwana && !mozePrzerwac && (
              <>
                <button disabled={zn ? !zn.jest || (zn.proponuje !== undefined && zn.proponuje >= ileRuchow - 1) || propozycja !== null : !ruchGracza || (remisBota !== null && (remisBota >= 0 || -remisBota - 1 === ileRuchow))}
                  onClick={() => void zaproponujRemis()}><Ikona nazwa="remis" />Remis</button>
                <button disabled={ocenia && !zn} className={poddaje === ileRuchow ? 'grozne' : ''} onBlur={() => setPoddaje(-1)}
                  onClick={() => { if (poddaje !== ileRuchow) return setPoddaje(ileRuchow); zmien((p) => ({ ...p, poddana: true })); ustawAnalize(null, 'gra') }}><Ikona nazwa="poddaj" />{poddaje === ileRuchow ? 'Na pewno?' : 'Poddaję'}</button>
              </>
            )}
            <button onClick={() => setObrocona(!obrocona)} aria-pressed={obrocona}><Ikona nazwa="obroc" />Obróć</button>
            <button disabled={!ileRuchow} onClick={() => eksportuj(partia)}><Ikona nazwa="pobierz" />PGN</button>
          </div>
          {zn?.jest && <Czat lista={zn.czat} wyslij={(tekst) => zmienZnajomego({ czat: [...ostatniStan.current.znajomy!.czat, { n: Date.now(), t: Date.now(), tekst, moja: true }] })} />}
        </aside>
      </main>
    </>
  )
}
