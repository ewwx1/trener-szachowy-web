import { useEffect, useRef, useState } from 'react'
import { losujMotyw, slabosci, wybierzZMotywem } from '../logika/dobor'
import { zaliczDzien } from '../logika/postep'
import { doPowtorki, karty, zapiszWynik } from '../logika/powtorki'
import { odtworz, wykonaj } from '../logika/szachy'
import { dobryRuch, MOTYWY, nazwyMotywow, poZadaniu, przedzial, wczytajZadania, wybierz, zapiszZadania, type Zadanie } from '../logika/zadania'
import { brakLinii, uzupelnijLinie, wczytajBledy } from '../logika/zapis'
import type { Sedzia } from '../silniki/przegladarka'
import { usePodglad } from './klawiatura'
import { Licznik } from './Licznik'
import { Plansza } from './Plansza'
import { Podglad, KOLORY, Naglowek, Segment, strzalka, TytulPanelu } from './wspolne'

const cache = new Map<string, Promise<unknown>>()
function pobierz<T>(url: string): Promise<T> {
  if (!cache.has(url)) {
    const brak = 'Nie udało się pobrać zadań. Sprawdź połączenie i spróbuj ponownie.'
    const p = fetch(import.meta.env.BASE_URL + url).then((r) => { if (!r.ok) throw new Error(brak); return r.json() }, () => { throw new Error(brak) })
    p.catch(() => cache.delete(url))
    cache.set(url, p)
  }
  return cache.get(url) as Promise<T>
}

type Status = 'rozwiazuj' | 'zle' | 'udane' | 'porazka'
type Dobor = 'bledy' | 'wszystkie' | 'motyw'
interface Proba { z: Zadanie; powtorka: boolean; podBledy: boolean; krok: number; status: Status; zaliczone: boolean; podpowiedz: 0 | 1 | 2; zmiana: number | null }

/** motyw: seria zadań na jeden motyw, otwarta z „Moich błędów” */
export function Zadania({ sf, motyw, doBledow, onMenu }: { sf: Sedzia | null; motyw?: string; doBledow: () => void; onMenu: () => void }) {
  const [slabe, setSlabe] = useState(() => slabosci(wczytajBledy(localStorage)))
  const [dobor, setDobor] = useState<Dobor>(motyw ? 'motyw' : 'bledy')
  const [stan, setStan] = useState(() => wczytajZadania(localStorage))
  const [proba, setProba] = useState<Proba | null>(null)
  const [blad, setBlad] = useState('')
  const nr = useRef(0)
  const [pomylki, setPomylki] = useState(0)
  const pominiete = useRef(new Set<string>()) // powtórki pokazane w tej sesji

  // błędy ze starszych wersji nie mają linii silnika, bez których nie znamy motywu
  useEffect(() => {
    if (!sf) return
    let aktualne = true
    void (async () => {
      for (const b of wczytajBledy(localStorage).slice(0, 40).filter(brakLinii)) {
        if (!aktualne) return
        await uzupelnijLinie(sf, localStorage, b)
        if (aktualne) setSlabe(slabosci(wczytajBledy(localStorage)))
      }
    })().catch(() => {})
    return () => { aktualne = false }
  }, [sf])

  /** Zadanie z motywem na poziomie gracza, a gdy tu się skończyły, z sąsiednich przedziałów. */
  async function zMotywem(m: string, p: number, dostepne: number[], aktualny: typeof stan) {
    for (const d of [0, -100, 100, -200, 200]) {
      if (!dostepne.includes(p + d)) continue
      const z = wybierzZMotywem(await pobierz<Zadanie[]>(`zadania/${p + d}.json`), aktualny, m)
      if (z) return z
    }
    return null
  }

  async function nastepne(aktualny = stan, jak = dobor) {
    const moj = ++nr.current
    setBlad('')
    try {
      // najpierw zaległe powtórki nieudanych zadań
      const k = karty(localStorage)
      const zalegle = jak === 'motyw' ? undefined : aktualny.doPowtorki.find((z) => !pominiete.current.has(z[0]) && doPowtorki(k[`zad:${z[0]}`]))
      let z = zalegle
      let podBledy = false
      if (!z) {
        const indeks = await pobierz<Record<string, number>>('zadania/indeks.json')
        const dostepne = Object.keys(indeks).map(Number)
        const p = przedzial(aktualny.rating, dostepne)
        const m = jak === 'motyw' ? motyw! : jak === 'bledy' ? losujMotyw(slabe) : null
        z = (m && await zMotywem(m, p, dostepne, aktualny)) || undefined
        podBledy = !!z
        z ??= wybierz(await pobierz<Zadanie[]>(`zadania/${p}.json`), aktualny)
      } else pominiete.current.add(z[0])
      if (moj === nr.current) setProba({ z, podBledy, powtorka: !!zalegle, krok: 0, status: 'rozwiazuj', zaliczone: false, podpowiedz: 0, zmiana: null })
    } catch (e) {
      setBlad(e instanceof Error ? e.message : String(e))
    }
  }

  useEffect(() => { void nastepne(); return () => { nr.current++ } }, []) // eslint-disable-line react-hooks/exhaustive-deps

  const ruchy = proba ? proba.z[1].split(' ') : []
  // parzyste kroki to ruchy rywala: program wykonuje je sam
  useEffect(() => {
    // po "Pokaż rozwiązanie" odgrywają się wszystkie
    const sam = proba?.status === 'porazka' || (proba?.status === 'rozwiazuj' && proba.krok % 2 === 0)
    if (!proba || !sam || proba.krok >= ruchy.length) return
    const t = setTimeout(() => setProba((p) => p && { ...p, krok: p.krok + 1 }), proba.status === 'porazka' ? 900 : 500)
    return () => clearTimeout(t)
  }, [proba?.z, proba?.krok, proba?.status]) // eslint-disable-line react-hooks/exhaustive-deps

  /** Liczy się tylko pierwsze podejście. */
  function rozlicz(udane: boolean): Partial<Proba> {
    if (!proba || proba.zaliczone) return {}
    let nowy = stan
    if (!proba.powtorka) nowy = poZadaniu(stan, proba.z, udane)
    if (!udane && !proba.powtorka) nowy = { ...nowy, doPowtorki: [...nowy.doPowtorki, proba.z].slice(-200) }
    if (!udane || proba.powtorka) zapiszWynik(localStorage, `zad:${proba.z[0]}`, udane)
    zapiszZadania(localStorage, nowy)
    zaliczDzien(localStorage)
    setStan(nowy)
    return { zaliczone: true, zmiana: proba.powtorka ? null : Math.round(nowy.rating) - Math.round(stan.rating) }
  }

  const fen = proba ? odtworz({ start: proba.z[0], ruchy: [...ruchy.slice(0, proba.krok), ...(proba.status === 'udane' ? ruchy.slice(proba.krok) : [])] }).fen() : null
  const strona = proba ? (proba.z[0].split(' ')[1] === 'w' ? 'b' : 'w') : 'w'
  const mojRuch = !!proba && proba.krok % 2 === 1 && (proba.status === 'rozwiazuj' || proba.status === 'zle')
  const oczekiwany = mojRuch ? ruchy[proba.krok] : null

  function rusz(uci: string) {
    if (!proba || !oczekiwany || !fen) return
    if (!dobryRuch(fen, oczekiwany, uci)) { setPomylki((n) => n + 1); return setProba({ ...proba, ...rozlicz(false), status: 'zle' }) }
    // inny mat niż w bazie też kończy zadanie
    const koniec = proba.krok + 1 >= ruchy.length || uci !== oczekiwany
    if (!koniec) return setProba({ ...proba, krok: proba.krok + 1, status: 'rozwiazuj', podpowiedz: 0 })
    const wynik = proba.zaliczone ? {} : rozlicz(true)
    setProba({ ...proba, ...wynik, krok: ruchy.length, status: 'udane', podpowiedz: 0 })
  }

  function rozwiazanie() {
    if (!proba) return
    setProba({ ...proba, ...rozlicz(false), status: 'porazka', krok: Math.min(1, proba.krok), podpowiedz: 0 })
  }

  // strzałki: wcześniejsze pozycje, tylko to, co już padło na planszy
  const zagranych = proba?.status === 'udane' ? ruchy.length : proba?.krok ?? 0
  const [ogladany, wroc] = usePodglad(zagranych, `${proba?.z[0]}:${zagranych}`)
  const gotowe = proba?.status === 'udane' || proba?.status === 'porazka'
  const rozwiazanieSan = () => {
    const gra = odtworz({ start: proba!.z[0], ruchy: [ruchy[0]] })
    return ruchy.slice(1).map((u) => wykonaj(gra, u).san).join(' ')
  }

  return (
    <>
      <Naglowek tytul="Zadania" onMenu={onMenu} />
      <main className="nauka" data-krok={proba?.krok ?? ''} data-status={proba?.status ?? ''} data-zadanie={proba?.z[0] ?? ''} data-ruchy={proba?.z[1] ?? ''}>
        <div className="srodek">
          {fen && proba && (
            <Plansza fen={ogladany === null ? fen : odtworz({ start: proba.z[0], ruchy: ruchy.slice(0, ogladany) }).fen()} orientacja={strona === 'w' ? 'white' : 'black'} aktywna={mojRuch && ogladany === null} onRuch={rusz}
              reakcja={proba.status === 'udane' ? { typ: 'dobrze', nr: proba.z[0] } : proba.status === 'zle' ? { typ: 'zle', nr: pomylki } : undefined}
              ostatni={ogladany !== null ? ruchy[ogladany - 1] : proba.status === 'udane' ? ruchy.at(-1) : proba.krok ? ruchy[proba.krok - 1] : undefined}
              strzalki={ogladany === null && proba.podpowiedz === 2 && oczekiwany ? [strzalka(oczekiwany, KOLORY.najlepszy)] : []}
              wskazane={ogladany === null && proba.podpowiedz === 1 && oczekiwany ? [oczekiwany.slice(0, 2)] : undefined} />
          )}
        </div>
        <aside>
          <TytulPanelu tytul="Zadania" />
          <div className="liczby">
            <div><b><Licznik wartosc={Math.round(stan.rating)} /></b><small>ranking zadań{stan.rd > 150 ? ' (ustala się)' : ''}</small></div>
            <div><b>{stan.rozwiazane ? `${Math.round((100 * stan.udane) / stan.rozwiazane)}%` : '–'}</b><small>trafień z {stan.rozwiazane}</small></div>
          </div>
          {dobor === 'motyw' ? (
            <div className="przyciski"><p>Ćwiczysz motyw: <b>{MOTYWY[motyw!]}</b></p><button onClick={doBledow}>Wróć do błędów</button></div>
          ) : (
            <>
              <Segment nazwa="Dobór zadań" wartosc={dobor} zmien={(d) => { setDobor(d); void nastepne(stan, d) }} opcje={[['bledy', 'Pod moje błędy'], ['wszystkie', 'Wszystkie']]} />
              {dobor === 'bledy' && <p className="uwaga">{slabe.length ? <>Najczęściej w Twoich błędach: {slabe.slice(0, 3).map((x) => `${MOTYWY[x.motyw]} (${x.ile})`).join(', ')}.</> : 'Zagraj kilka partii. Z Twoich błędów dowiem się, jakich zadań potrzebujesz.'}</p>}
            </>
          )}
          {blad && <p className="alarm">{blad}</p>}
          <div className="werdykt" aria-live="polite">
            {!proba && blad ? <button className="glowny" onClick={() => void nastepne()}>Spróbuj ponownie</button> : !proba ? <p>Szukam zadania...</p> : (
              <>
                {ogladany !== null && <Podglad wroc={wroc} />}
                {proba.powtorka && <p className="tryb">Powtórka zadania, które Ci nie wyszło</p>}
                {proba.status === 'rozwiazuj' && <p><b>Grasz {strona === 'w' ? 'białymi' : 'czarnymi'}.</b> Znajdź najlepszy ruch.</p>}
                {proba.status === 'zle' && <p className="zle">To nie to. Spróbuj jeszcze raz.</p>}
                {proba.status === 'udane' && <p className="dobrze">Rozwiązane.{proba.zmiana !== null && ` Ranking ${proba.zmiana >= 0 ? '+' : ''}${proba.zmiana}`}</p>}
                {proba.status === 'porazka' && <p>Rozwiązanie: <b>{rozwiazanieSan()}</b>{proba.zmiana !== null && ` (ranking ${proba.zmiana})`}</p>}
                {gotowe && proba.podBledy && dobor === 'bledy' && <p>To zadanie było dobrane pod Twoje błędy.</p>}
                {gotowe && <p className="uwaga">Motyw: {nazwyMotywow(proba.z[3]).join(', ') || 'taktyka'}. Trudność {proba.z[2]}.</p>}
                <div className="przyciski">
                  {!gotowe && <button disabled={!mojRuch} onClick={() => setProba({ ...proba, ...rozlicz(false), podpowiedz: proba.podpowiedz ? 2 : 1 })}>Podpowiedź</button>}
                  {!gotowe && <button onClick={rozwiazanie}>Pokaż rozwiązanie</button>}
                  {gotowe && <button className="glowny" onClick={() => nastepne()}>Następne zadanie</button>}
                </div>
              </>
            )}
          </div>
          <p className="uwaga">Podpowiedź i błędny ruch liczą się jako nietrafione. Nietrafione zadania wracają w powtórkach.</p>
        </aside>
      </main>
    </>
  )
}
