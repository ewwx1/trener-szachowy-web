// Tryb „Nauka”: plan na 30 minut (dzień A: trening, dzień B: gra), kroki odblokowują się po kolei, a niżej postęp.
import { useEffect, useMemo, useRef, useState } from 'react'
import type { Kurs, Wariant } from '../dane/debiuty'
import { pobierzPartie } from '../logika/chessCom'
import { widoczne } from '../logika/kursy'
import { NAZWY } from '../logika/ocena'
import { bezOceny, wynikPartii, type Partia } from '../logika/partia'
import {
  bledyPartii, dalej, dzisiaj, jestCicha, KROKI, MIN_PARTII, partiaZaliczona, pomiar, potasuj, pozycjeZPartii, RUTYNA,
  skonczony, tropy, wczytajNauke, wybierzGrozby, wybierzWarianty, zagrozenia, zapiszDzien, zapiszNauke,
  type Dzien, type Grube, type Kandydat, type Krok, type StanNauki,
} from '../logika/plan'
import { zaliczDzien } from '../logika/postep'
import { karty } from '../logika/powtorki'
import { zaliczony } from '../logika/puzzle'
import { ocenRuch, type Ocena } from '../logika/sedzia'
import { odtworz, wykonaj } from '../logika/szachy'
import { dodajPartie, doCwiczen, dopiszOcene, wczytajBledy, wczytajPartie, type Blad } from '../logika/zapis'
import { nowyZegar } from '../logika/zegar'
import type { Zadanie } from '../logika/zadania'
import { Poprawka } from './Bledy'
import { Lekcja } from './Debiuty'
import { Koncowka } from './Koncowka'
import { wybranaSila } from './Menu'
import { Plansza } from './Plansza'
import { KOLORY, Naglowek, strzalka, TytulPanelu, useAnaliza, useOcenyPoPartii, type Silniki, ladujeBota } from './wspolne'

interface Props { s: Silniki | null; onMenu: () => void; graj: (p: Partia) => void }

/** Zapis postępu kroku: zawsze od świeżego stanu, bo ćwiczenia zapisują po kilka razy. */
function zapisz(f: (d: Dzien, s: StanNauki) => Dzien) {
  const stan = wczytajNauke(localStorage)
  const d = f(dzisiaj(stan), stan)
  try { zapiszNauke(localStorage, zapiszDzien(stan, d)); zaliczDzien(localStorage) } catch { /* pełna pamięć: ćwiczenie idzie dalej */ }
}
const zalicz = (wymagane?: number) => zapisz((d) => dalej(d, 1, wymagane))

export function Nauka({ s, onMenu, graj }: Props) {
  const [krok, setKrok] = useState<Krok | null>(null)
  const wroc = () => { setKrok(null); window.scrollTo(0, 0) }
  if (krok && s) {
    const wspolne = { s, wroc, onMenu }
    if (krok === 'powtorki') return <Powtorki {...wspolne} />
    if (krok === 'analiza') return <Analiza {...wspolne} />
    if (krok === 'grozby') return <Grozby {...wspolne} />
    if (krok === 'spokojne') return <Spokojne {...wspolne} />
    if (krok === 'koncowka') return <Koncowka {...wspolne} naKoniec={() => zapisz((d) => (KROKI[d.typ][d.krok]?.krok === 'koncowka' ? dalej(d) : d))} />
    if (krok === 'otwarcia') return <Otwarcia {...wspolne} graj={graj} />
  }
  return <Plan s={s} onMenu={onMenu} graj={graj} otworz={(k) => { setKrok(k); window.scrollTo(0, 0) }} />
}

// ---------- ekran planu ----------

function Plan({ s, onMenu, graj, otworz }: Props & { otworz: (k: Krok) => void }) {
  const [stan, setStan] = useState(() => wczytajNauke(localStorage))
  const [partie, setPartie] = useState(() => wczytajPartie(localStorage))
  const d = dzisiaj(stan)
  const kroki = KROKI[d.typ]
  const zPlanu = partie.filter((p) => p.nauka === d.data)
  const przerwana = zPlanu.find((p) => !wynikPartii(p))

  const ustaw = (x: StanNauki) => { try { zapiszNauke(localStorage, x) } catch { /* pełna pamięć */ } setStan(x) }

  // skończona partia z planu zalicza krok sama
  useEffect(() => {
    const p = kroki[d.krok]?.krok === 'partia' && zPlanu.find(partiaZaliczona)
    if (p) ustaw(zapiszDzien(stan, dalej({ ...d, partiaId: p.id })))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  function zagraj() {
    if (przerwana) return graj(przerwana)
    graj({
      id: crypto.randomUUID(), data: new Date().toISOString(), eloBota: wybranaSila(), ruchy: [], nauka: d.data,
      kolorGracza: Math.random() < 0.5 ? 'w' : 'b', zegar: nowyZegar(10, 0),
    })
  }

  return (
    <>
      <Naglowek tytul="Nauka" onMenu={onMenu} />
      <main className="lista" data-dzien={d.typ} data-krok={d.krok}>
        <section className="karta">
          <h2>Dzień {d.typ}: {d.typ === 'A' ? 'trening' : 'gra'}, ok. 30 minut</h2>
          <p className="uwaga">{skonczony(d) ? `Plan na dziś zrobiony. Jutro dzień ${d.typ === 'A' ? 'B' : 'A'}.` : 'Kroki po kolei: następny otwiera się po poprzednim. Reszta aplikacji jest otwarta jak zawsze.'}</p>
          <ol className="kroki">
            {kroki.map((k, i) => {
              const jaki = i < d.krok ? 'gotowy' : i === d.krok ? 'teraz' : 'zamkniety'
              return (
                <li key={k.krok} data-stan={jaki}>
                  <i aria-hidden>{jaki === 'gotowy' ? '✓' : i + 1}</i>
                  <div>
                    <b>{k.nazwa}</b>
                    <small>ok. {k.minuty} min{jaki === 'teraz' && d.licznik > 0 && `, zrobione ${d.licznik} z ${k.ile}`}{jaki === 'zamkniety' && ', po poprzednim kroku'}</small>
                  </div>
                  {jaki === 'teraz' && (
                    <button className="glowny" disabled={!s || ((k.krok === 'partia' || k.krok === 'koncowka') && !s.botGotowy)} onClick={() => (k.krok === 'partia' ? zagraj() : otworz(k.krok))}>
                      {!s ? 'Ładuję...' : (k.krok === 'partia' || k.krok === 'koncowka') && !s.botGotowy ? ladujeBota(s.postepBota) : k.krok === 'partia' && przerwana ? 'Wróć' : d.licznik ? 'Dalej' : 'Zacznij'}
                    </button>
                  )}
                </li>
              )
            })}
          </ol>
          {s && !s.botGotowy && ['partia', 'koncowka'].includes(kroki[d.krok]?.krok) && <p className="uwaga" role="status">Bot się pobiera (ok. 60 MB). Na wolnym łączu to kilka minut, potem zostaje w przeglądarce.</p>}
          {d.krok === 0 && d.licznik === 0 && (
            <div className="przyciski"><button onClick={() => ustaw(zapiszDzien(stan, { ...d, typ: d.typ === 'A' ? 'B' : 'A' }))}>Dziś wolę dzień {d.typ === 'A' ? 'B (z partią)' : 'A (bez partii)'}</button></div>
          )}
          <div className="rutyna"><b>Rutyna przed każdym ruchem</b><ol>{RUTYNA.map((r) => <li key={r}>{r}</li>)}</ol></div>
        </section>

        <Postep s={s} stan={stan} partie={partie} odswiez={() => setPartie(wczytajPartie(localStorage))} />
        <Otwieranie stan={stan} ustaw={ustaw} />
      </main>
    </>
  )
}

function Otwieranie({ stan, ustaw }: { stan: StanNauki; ustaw: (s: StanNauki) => void }) {
  const kursy = widoczne(localStorage).filter((k) => k.grupa === 'e4' || k.grupa === 'd4' || k.grupa === 'czarne')
  const wybor = (kolor: 'w' | 'b', klucz: 'biale' | 'czarne', nazwa: string) => (
    <label>{nazwa}
      <select value={stan[klucz]} onChange={(e) => ustaw({ ...stan, [klucz]: e.target.value })}>
        {kursy.filter((k) => k.kolor === kolor).map((k) => <option key={k.id} value={k.id}>{k.nazwa}</option>)}
      </select>
    </label>
  )
  return (
    <section className="karta jak">
      <h2>Twoje otwarcia w planie</h2>
      <div className="wybor">{wybor('w', 'biale', 'Białymi')}{wybor('b', 'czarne', 'Czarnymi')}</div>
      <details>
        <summary>Jak uczyć się otwarć</summary>
        <ol>
          <li><b>Dwa otwarcia, nie więcej.</b> Jedno białymi, jedno czarnymi. Resztę i gambity dołóż, gdy te dwa idą z pamięci.</li>
          <li><b>Najpierw sens, potem ruchy.</b> W „Poznaj” powiedz przy każdym ruchu własnymi słowami, po co się go gra.</li>
          <li><b>Pierwsze 6-8 ruchów wystarczy.</b> Na Twoim poziomie rywale szybko schodzą z teorii.</li>
          <li><b>Odtwarzaj „Z pamięci”.</b> Termin następnej powtórki wyznacza aplikacja: po pomyłce wraca szybciej, po bezbłędnym przejściu później.</li>
          <li><b>Mieszaj kolory.</b> Plan podaje na zmianę linie białych i czarnych. Trudniej, ale lepiej zostaje w głowie.</li>
          <li><b>Po partii sprawdź jedno:</b> w którym ruchu wyszedłeś z teorii i co należało zagrać. Pokazuje to ekran po partii.</li>
        </ol>
        <p><b>Rywal gra coś nieznanego?</b> Sprawdź, co grozi, zajmij centrum, wyprowadź skoczki i gońce, zrób roszadę.</p>
        <p className="uwaga">Samo wkuwanie ruchów nie naprawi podstawiania figur, dlatego otwarcia dostają w planie tylko kilka minut.</p>
      </details>
    </section>
  )
}

const procent = (x: { ok: number; razem: number }) => Math.round((100 * x.ok) / x.razem)
const liczba = (g: Grube) => g.naSto.toFixed(1).replace('.', ',')
const START_BLITZ = 720, PROGI_BLITZ = [800, 900, 1000]

function Postep({ s, stan, partie, odswiez }: { s: Silniki | null; stan: StanNauki; partie: Partia[]; odswiez: () => void }) {
  const m = useMemo(() => pomiar(partie, stan.od), [partie, stan.od])
  const doOceny = partie.find((p) => p.chessCom?.tempo === 'blitz' && bezOceny(p) > 0)
  const czeka = partie.filter((p) => p.chessCom?.tempo === 'blitz' && bezOceny(p) > 0).length
  useOcenyPoPartii(s?.sf ?? null, s?.ksiazka ?? null, doOceny, (i, o) => { try { dopiszOcene(localStorage, doOceny!, i, o) } catch { /* pełna pamięć */ } odswiez() })

  const [nick, setNick] = useState(() => { try { return JSON.parse(localStorage.getItem('trener.ustawienia') ?? '{}').nick ?? '' } catch { return '' } })
  const [pobieram, setPobieram] = useState(false)
  const [komunikat, setKomunikat] = useState('')
  async function pobierz() {
    setPobieram(true)
    setKomunikat('')
    try {
      const nowe = await pobierzPartie(nick, fetch, ['blitz'])
      const ile = dodajPartie(localStorage, nowe)
      try { localStorage.setItem('trener.ustawienia', JSON.stringify({ ...JSON.parse(localStorage.getItem('trener.ustawienia') ?? '{}'), nick })) } catch { /* nick wpiszesz ponownie */ }
      odswiez()
      setKomunikat(ile ? `Nowe partie blitz: ${ile}. Silnik je teraz ocenia.` : 'Nie ma nowych partii blitz.')
    } catch (e) {
      setKomunikat(e instanceof Error ? e.message : String(e))
    }
    setPobieram(false)
  }

  const ranking = m.rankingi.at(-1)?.ranking
  const prog = PROGI_BLITZ.find((p) => p > (ranking ?? START_BLITZ))
  const grozby = stan.dni.filter((d) => d.grozby?.razem).slice(-6)

  return (
    <section className="karta">
      <h2>Postęp</h2>
      <div className="liczby">
        <div><b>{ranking ?? '–'}</b><small>blitz na chess.com{ranking ? (prog ? `, do ${prog} brakuje ${prog - ranking}` : ', cel 1000 osiągnięty') : `, start ${START_BLITZ}, cel 1000`}</small></div>
        <div><b>{m.po ? liczba(m.po) : m.przed ? liczba(m.przed) : '–'}</b><small>grubych błędów na 100 ruchów{m.po ? ` od startu planu (${m.po.partii} partii)` : m.przed ? ` przed planem (${m.przed.partii} partii), to Twój punkt startu` : ''}</small></div>
      </div>
      {m.po && m.przed && <p>Przed planem: <b>{liczba(m.przed)}</b>. Teraz: <b>{liczba(m.po)}</b>.</p>}
      {!m.po && !m.przed && <p className="uwaga">Za mało danych: potrzeba {MIN_PARTII} ocenionych partii blitz. Pobierz je niżej i zostaw ten ekran otwarty.</p>}
      {m.rankingi.length > 1 ? <WykresRankingu punkty={m.rankingi.map((r) => r.ranking)} /> : <p className="uwaga">Wykres rankingu pojawi się po pobraniu co najmniej 2 partii blitz.</p>}
      {grozby.length > 0 && <p>„Co mi grozi?”, trafienia: {grozby.map((d) => `${procent(d.grozby!)}%`).join(' → ')}</p>}
      <form className="z-chess" onSubmit={(e) => { e.preventDefault(); void pobierz() }}>
        <input type="text" value={nick} onChange={(e) => setNick(e.target.value)} maxLength={30} placeholder="Twój nick na chess.com" aria-label="Twój nick na chess.com" autoCapitalize="off" autoComplete="off" spellCheck={false} />
        <button type="submit" disabled={pobieram || !nick.trim()}>{pobieram ? 'Pobieram...' : 'Pobierz partie blitz'}</button>
      </form>
      {komunikat && <p role="status">{komunikat}</p>}
      {czeka > 0 && <p className="uwaga" role="status">Oceniam partie blitz, zostało: {czeka}. Trwa to, gdy ten ekran jest otwarty.</p>}
      <p className="uwaga">Pobieram 10 ostatnich partii. Rób to po każdych kilku partiach, najlepiej raz w tygodniu.</p>
    </section>
  )
}

function WykresRankingu({ punkty }: { punkty: number[] }) {
  const dol = Math.min(700, ...punkty) - 20, gora = Math.max(1000, ...punkty) + 20
  const y = (v: number) => 150 - ((v - dol) / (gora - dol)) * 140
  const x = (i: number) => 36 + (i / (punkty.length - 1)) * 280
  return (
    <svg className="ranking" viewBox="0 0 324 160" role="img" aria-label={`Ranking blitz od ${punkty[0]} do ${punkty.at(-1)}`}>
      {PROGI_BLITZ.map((p) => <g key={p}><line x1="36" x2="316" y1={y(p)} y2={y(p)} /><text x="0" y={y(p) + 4}>{p}</text></g>)}
      <polyline points={punkty.map((v, i) => `${x(i)},${y(v)}`).join(' ')} />
      <circle cx={x(punkty.length - 1)} cy={y(punkty.at(-1)!)} r="4" />
    </svg>
  )
}

// ---------- ćwiczenia ----------

interface Cwiczenie { s: Silniki; wroc: () => void; onMenu: () => void }

/** Krok, dla którego dziś nie ma materiału: mówimy to i przechodzimy dalej. */
function Brak({ tytul, tekst, wroc, onMenu }: { tytul: string; tekst: string; wroc: () => void; onMenu: () => void }) {
  return (
    <>
      <Naglowek tytul={tytul} onMenu={onMenu} />
      <main className="lista">
        <section className="karta">
          <p>{tekst}</p>
          <div className="przyciski"><button className="glowny" onClick={() => { zapisz((d) => dalej(d, KROKI[d.typ][d.krok].ile)); wroc() }}>Dalej w planie</button></div>
        </section>
      </main>
    </>
  )
}

/** Mini puzzle z listy błędów, po kolei. Licznik rośnie dopiero po próbie. */
function SeriaBledow({ lista, tytul, s, wroc, onMenu }: Cwiczenie & { lista: Blad[]; tytul: string }) {
  const [nr, setNr] = useState(0)
  const wymagane = useRef(dzisiaj(wczytajNauke(localStorage)).licznik + lista.length)
  const byla = useRef(false)
  function nastepny() {
    zalicz(wymagane.current)
    byla.current = false
    if (nr + 1 >= lista.length) wroc()
    else setNr(nr + 1)
  }
  return (
    <>
      <Naglowek tytul={tytul} onMenu={onMenu}><button onClick={wroc}>Wróć do planu</button></Naglowek>
      <Poprawka key={lista[nr].id} s={s} zapisany={lista[nr]} dalej={nastepny} naWynik={() => { byla.current = true }} tytul={`${tytul}: ${nr + 1} z ${lista.length}`} />
    </>
  )
}

function Powtorki(p: Cwiczenie) {
  const [lista] = useState(() => {
    const d = dzisiaj(wczytajNauke(localStorage))
    return doCwiczen(localStorage).slice(0, KROKI[d.typ][d.krok].ile - d.licznik)
  })
  if (!lista.length) return <Brak {...p} tytul="Powtórki z Twoich błędów" tekst="Nie masz jeszcze zapisanych błędów. Zagraj partię albo pobierz partie z chess.com, a jutro będzie co powtarzać." />
  return <SeriaBledow {...p} lista={lista} tytul="Powtórki" />
}

function Analiza(p: Cwiczenie) {
  const [lista] = useState(() => {
    const d = dzisiaj(wczytajNauke(localStorage))
    return bledyPartii(wczytajBledy(localStorage), d.partiaId ?? '').slice(d.licznik)
  })
  if (!lista.length) return <Brak {...p} tytul="Błędy z tej partii" tekst="W tej partii nie ma błędów do poprawienia. Tak trzymaj." />
  return <SeriaBledow {...p} lista={lista} tytul="Błędy z partii" />
}

function Otwarcia({ s, wroc, onMenu, graj }: Cwiczenie & { graj: (p: Partia) => void }) {
  const [plan] = useState(() => {
    const stan = wczytajNauke(localStorage)
    const d = dzisiaj(stan)
    const wszystkie = widoczne(localStorage).flatMap((kurs) => kurs.warianty.map((wariant) => ({ id: wariant.id, kurs, wariant })))
    const z = (id: string) => wszystkie.filter((w) => w.kurs.id === id)
    const inne = wszystkie.filter((w) => w.kurs.id !== stan.biale && w.kurs.id !== stan.czarne)
    const ile = KROKI[d.typ][d.krok].ile - d.licznik
    return wybierzWarianty(z(stan.biale), z(stan.czarne), inne, karty(localStorage), ile) as { id: string; kurs: Kurs; wariant: Wariant }[]
  })
  const [nr, setNr] = useState(0)
  const [zrobiony, setZrobiony] = useState(false)
  const wymagane = useRef(dzisiaj(wczytajNauke(localStorage)).licznik + plan.length)
  const w = plan[nr]
  if (!w) return <Brak {...{ wroc, onMenu }} tytul="Otwarcia z pamięci" tekst="Nie ma wariantów do powtórzenia." />
  const ostatni = nr + 1 >= plan.length
  return (
    <Lekcja key={w.id} s={s} kurs={w.kurs} wariant={w.wariant} onMenu={onMenu} graj={graj}
      powrot={!zrobiony ? 'Wróć do planu' : ostatni ? 'Dalej w planie' : 'Następny wariant'}
      naKoniec={() => { if (!zrobiony) { setZrobiony(true); zalicz(wymagane.current) } }}
      onWroc={() => { if (zrobiony && !ostatni) { setZrobiony(false); setNr(nr + 1) } else wroc() }} />
  )
}

const NAZWA_FIGURY: Record<string, string> = { p: 'pionek', n: 'skoczek', b: 'goniec', r: 'wieża', q: 'hetman', k: 'król' }

/** Pozycje z własnych partii; gdy ich brakuje, dochodzą pozycje z zadań Lichess po pierwszym ruchu rozwiązania. */
async function kandydaciGrozb(): Promise<Kandydat[]> {
  const wlasne = pozycjeZPartii(wczytajPartie(localStorage))
  if (wybierzGrozby(wlasne).length >= 10) return wlasne
  const r = await fetch(`${import.meta.env.BASE_URL}zadania/1200.json`)
  if (!r.ok) throw new Error('Nie udało się pobrać pozycji.')
  const zadania = potasuj((await r.json()) as Zadanie[]).slice(0, 60)
  return [...wlasne, ...zadania.map((z) => {
    const [a, b] = z[1].split(' ')
    return { fen: odtworz({ start: z[0], ruchy: [a, b] }).fen(), ostatni: b }
  })]
}

function Grozby({ wroc, onMenu }: Cwiczenie) {
  const [lista, setLista] = useState<ReturnType<typeof wybierzGrozby> | null>(null)
  const [awaria, setAwaria] = useState('')
  const [nr, setNr] = useState(0)
  const [odp, setOdp] = useState<{ pole: string | null; dobrze: boolean } | null>(null)
  const start = useRef(dzisiaj(wczytajNauke(localStorage)).licznik)
  useEffect(() => {
    let aktualne = true
    kandydaciGrozb().then((k) => {
      const d = dzisiaj(wczytajNauke(localStorage))
      if (aktualne) setLista(wybierzGrozby(k, KROKI[d.typ][d.krok].ile - d.licznik))
    }).catch((e) => { if (aktualne) setAwaria(e instanceof Error ? e.message : String(e)) })
    return () => { aktualne = false }
  }, [])

  if (lista && !lista.length) return <Brak {...{ wroc, onMenu }} tytul="Co mi grozi?" tekst="Nie ma pozycji do ćwiczenia." />
  const z = lista?.[nr]
  const gra = z && odtworz({ start: z.fen, ruchy: [] })
  function odpowiedz(pole: string | null) {
    if (!z || !gra || odp) return
    if (pole && gra.get(pole as 'a1')?.color !== gra.turn()) return // tylko własne figury
    const dobrze = pole ? z.pola.includes(pole as 'a1') : !z.pola.length
    setOdp({ pole, dobrze })
    zapisz((d) => dalej({ ...d, grozby: { ok: (d.grozby?.ok ?? 0) + (dobrze ? 1 : 0), razem: (d.grozby?.razem ?? 0) + 1 } }, 1, start.current + lista!.length))
  }
  function nastepna() {
    if (nr + 1 >= lista!.length) return wroc()
    setNr(nr + 1)
    setOdp(null)
  }
  const opis = z && gra ? z.pola.map((p) => `${NAZWA_FIGURY[gra.get(p)!.type]} ${p}`).join(', ') : ''

  return (
    <>
      <Naglowek tytul="Co mi grozi?" onMenu={onMenu}><button onClick={wroc}>Wróć do planu</button></Naglowek>
      <main className="nauka" data-fen={z?.fen ?? ''} data-pola={z?.pola.join(' ') ?? ''} data-nr={nr}>
        <div className="srodek">
          {z && gra && <Plansza fen={z.fen} orientacja={gra.turn() === 'w' ? 'white' : 'black'} aktywna={false} onRuch={() => {}} onPole={odpowiedz} ostatni={z.ostatni} strzalki={[]}
            wskazane={odp ? z.pola : undefined} reakcja={odp ? { typ: odp.dobrze ? 'dobrze' : 'zle', nr: z.fen } : undefined} />}
        </div>
        <aside>
          <TytulPanelu tytul={lista ? `Co mi grozi? ${Math.min(nr + 1, lista.length)} z ${lista.length}` : 'Co mi grozi?'}><button onClick={wroc}>Wróć do planu</button></TytulPanelu>
          {awaria && <p className="alarm">{awaria}</p>}
          <div className="werdykt" aria-live="polite">
            {!lista ? <p>Szukam pozycji...</p> : !z || !gra ? <p>Brak pozycji.</p> : (
              <>
                <p><b>Grasz {gra.turn() === 'w' ? 'białymi' : 'czarnymi'}.</b> Rywal właśnie ruszył (żółte pola). Kliknij swoją figurę albo pionka, którego może teraz zbić z zyskiem. Gdy grozi mat, kliknij króla.</p>
                {!odp && <div className="przyciski"><button onClick={() => odpowiedz(null)}>Nic mi nie grozi</button></div>}
                {odp && <p className={odp.dobrze ? 'dobrze' : 'zle'}>{odp.dobrze ? 'Dobrze.' : 'Nie tym razem.'} {z.pola.length ? `Zagrożone: ${opis}.${z.mat ? ' Rywal grozi matem w 1.' : ''}` : 'Nic nie wisiało.'}</p>}
                {odp && <div className="przyciski"><button className="glowny" onClick={nastepna}>{nr + 1 >= lista.length ? 'Dalej w planie' : 'Następna pozycja'}</button></div>}
              </>
            )}
          </div>
          <p className="uwaga">Sprawdzane są bicia z zyskiem i mat w 1. Widełek na następny ruch to ćwiczenie nie pyta.</p>
        </aside>
      </main>
    </>
  )
}

function Spokojne({ s, wroc, onMenu }: Cwiczenie) {
  // tylko raz: po ostatniej sztuce dzień nie ma już bieżącego kroku
  const [ile] = useState(() => { const d = dzisiaj(wczytajNauke(localStorage)); return { start: d.licznik, ile: KROKI[d.typ][d.krok].ile - d.licznik } })
  // własne partie, a bez nich końcówki wariantów z kursów
  const [kandydaci] = useState(() => {
    const wlasne = pozycjeZPartii(wczytajPartie(localStorage), 10, 60)
    const zKursow = widoczne(localStorage).filter((k) => k.grupa !== 'gambity' && k.grupa !== 'pulapki').flatMap((k) => k.warianty.map((w) => {
      const gra = odtworz({ ruchy: [] })
      for (const [san] of w.ruchy) gra.move(san)
      if (gra.turn() !== k.kolor) gra.undo()
      return { fen: gra.fen(), ostatni: undefined }
    }))
    return [...potasuj(wlasne), ...potasuj<Kandydat>(zKursow)]
  })
  const kursor = useRef(0)
  const [nr, setNr] = useState(0)
  const [z, setZ] = useState<(Kandydat & { najlepszy: string }) | null | undefined>(undefined)
  const [proba, setProba] = useState<{ uci: string; ocena?: Ocena } | null>(null)
  const [pokazane, setPokazane] = useState(false)
  const [trop, setTrop] = useState(false)
  const [awaria, setAwaria] = useState('')
  const zaliczona = useRef(false)
  const analizuj = useAnaliza(s.sf)

  useEffect(() => {
    let aktualne = true
    void (async () => {
      while (kursor.current < kandydaci.length) {
        const k = kandydaci[kursor.current++]
        if (!jestCicha(k.fen)) continue
        const [l] = await s.sf.analizuj({ start: k.fen, ruchy: [] }, { wezly: 300_000, warianty: 1, maxMs: 900 })
        if (!aktualne) return
        if (!l || l.mate !== undefined || Math.abs(l.cp) > 250) continue // rozstrzygnięte nie uczy planu
        const gra = odtworz({ start: k.fen, ruchy: [] })
        const ruch = wykonaj(gra, l.pv[0])
        if (ruch.captured || ruch.promotion || gra.isCheck()) continue
        return setZ({ ...k, najlepszy: l.pv[0] })
      }
      if (aktualne) setZ(null)
    })().catch((e) => { if (aktualne) setAwaria(String(e)) })
    return () => { aktualne = false }
  }, [nr]) // eslint-disable-line react-hooks/exhaustive-deps

  if (z === null) return <Brak {...{ wroc, onMenu }} tytul="Co tu zagrać?" tekst="Nie ma więcej spokojnych pozycji na dziś." />

  const solved = !!proba?.ocena && zaliczony(proba.ocena)
  const koniec = solved || pokazane
  function policz() {
    if (zaliczona.current) return
    zaliczona.current = true
    zalicz(ile.start + ile.ile)
  }
  async function rusz(uci: string) {
    if (!z) return
    setProba({ uci })
    try {
      const p = { start: z.fen, ruchy: [] }
      const ocena = await ocenRuch(s.sf, s.ksiazka, p, uci, analizuj(p))
      setProba({ uci, ocena })
      if (zaliczony(ocena)) policz()
    } catch (e) {
      setAwaria(String(e))
    }
  }
  function nastepna() {
    if (nr + 1 >= ile.ile) return wroc()
    zaliczona.current = false
    setZ(undefined); setProba(null); setPokazane(false); setTrop(false); setNr(nr + 1)
  }
  const gra = z ? odtworz({ start: z.fen, ruchy: [] }) : null
  const san = (uci: string) => wykonaj(odtworz({ start: z!.fen, ruchy: [] }), uci).san
  const tropyTu = z && trop ? tropy(z.fen) : []
  const fen = z ? (proba ? odtworz({ start: z.fen, ruchy: [proba.uci] }).fen() : z.fen) : ''
  const nieGrozi = z ? zagrozenia(z.fen) : null

  return (
    <>
      <Naglowek tytul="Co tu zagrać?" onMenu={onMenu}><button onClick={wroc}>Wróć do planu</button></Naglowek>
      <main className="nauka" data-fen={fen} data-najlepszy={z?.najlepszy ?? ''} data-nr={nr}>
        <div className="srodek">
          {z && gra && <Plansza fen={fen} orientacja={gra.turn() === 'w' ? 'white' : 'black'} aktywna={!proba && !pokazane} onRuch={rusz} ostatni={proba?.uci ?? z.ostatni}
            znaczek={proba?.ocena ? { pole: proba.uci.slice(2, 4), etykieta: proba.ocena.etykieta } : undefined}
            strzalki={pokazane && !proba ? [strzalka(z.najlepszy, KOLORY.najlepszy)] : []}
            reakcja={proba?.ocena ? { typ: solved ? 'dobrze' : 'zle', nr: proba.uci + nr } : undefined} />}
        </div>
        <aside>
          <TytulPanelu tytul={`Co tu zagrać? ${nr + 1} z ${ile.ile}`}><button onClick={wroc}>Wróć do planu</button></TytulPanelu>
          {awaria && <p className="alarm">{awaria}</p>}
          <div className="werdykt" aria-live="polite">
            {!z || !gra ? <p>Szukam spokojnej pozycji...</p> : (
              <>
                <p><b>Grasz {gra.turn() === 'w' ? 'białymi' : 'czarnymi'}.</b> {nieGrozi && !nieGrozi.pola.length && 'Nic nie wisi. '}Wybierz ruch, który coś poprawia. Zalicza się każdy prawie tak dobry jak najlepszy.</p>
                {trop && (tropyTu.length ? <ul>{tropyTu.map((t) => <li key={t}>{t}</li>)}</ul> : <p>Poszukaj figury, która robi najmniej.</p>)}
                {proba && !proba.ocena && <p>Oceniam...</p>}
                {proba?.ocena && <p className={solved ? 'dobrze' : 'zle'}><b>{san(proba.uci)}</b>: {NAZWY[proba.ocena.etykieta]}. {solved ? 'Zaliczone.' : 'Jest wyraźnie lepszy ruch.'}</p>}
                {koniec && <p>Silnik najbardziej lubi <b>{san(z.najlepszy)}</b>.</p>}
                <div className="przyciski">
                  {proba?.ocena && !solved && <button className="glowny" onClick={() => setProba(null)}>Spróbuj jeszcze raz</button>}
                  {!koniec && !trop && <button onClick={() => setTrop(true)}>Trop</button>}
                  {!koniec && <button disabled={!!proba && !proba.ocena} onClick={() => { setProba(null); setPokazane(true); policz() }}>Pokaż ruch</button>}
                  {koniec && <button className="glowny" onClick={nastepna}>{nr + 1 >= ile.ile ? 'Dalej w planie' : 'Następna pozycja'}</button>}
                </div>
              </>
            )}
          </div>
          <p className="uwaga">Tropy to fakty z planszy, nie plan silnika. Stockfish ocenia ruch, ale nie tłumaczy zamysłu.</p>
        </aside>
      </main>
    </>
  )
}

