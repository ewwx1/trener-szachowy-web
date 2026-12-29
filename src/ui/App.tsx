import { useCallback, useEffect, useRef, useState } from 'react'
import type { Ksiazka } from '../logika/ksiazka'
import type { Partia } from '../logika/partia'
import { maia, stockfish, type Bot, type Sedzia } from '../silniki/przegladarka'
import { Bledy } from './Bledy'
import { Chess2 } from './Chess2'
import { Boczny, type Dzialy } from './Boczny'
import { Koncowki } from './Koncowki'
import { Debiuty } from './Debiuty'
import { Gra } from './Gra'
import { Menu, wybranaSila, type Cel } from './Menu'
import { NaSlepo } from './NaSlepo'
import { Nauka } from './Nauka'
import { Przeglad } from './Przeglad'
import { Start } from './Start'
import { wczytajOpcje, zapiszOpcje, type Opcje } from '../logika/opcje'
import { odblokujDzwiek, ustawGlosnosc } from './dzwieki'
import { OpcjeKontekst, Ustawienia } from './Ustawienia'
import { Zadania } from './Zadania'
import { Naglowek } from './wspolne'

type Ekran = { nazwa: 'menu' | Cel; motyw?: string } | { nazwa: 'gra' | 'przeglad'; partia: Partia }

export function App() {
  const [wejscie, setWejscie] = useState(0) // klik w "Debiuty" z lekcji otwiera listę od nowa
  const [ekran, ustawEkran] = useState<Ekran>({ nazwa: 'menu' })
  const nazwaEkranu = useRef(ekran.nazwa)
  nazwaEkranu.current = ekran.nazwa
  // Wstecz w przeglądarce i gest na telefonie wracają do menu, zamiast zamykać aplikację
  const setEkran = useCallback((e: Ekran) => {
    if (e.nazwa !== 'menu' && !history.state?.trener) history.pushState({ trener: 1 }, '')
    ustawEkran(e)
    setWejscie((n) => n + 1)
    window.scrollTo(0, 0)
  }, [])
  useEffect(() => {
    const f = (e: PopStateEvent) => {
      if (e.state?.trener && nazwaEkranu.current === 'debiuty') return // z lekcji na listę; obsługuje Debiuty
      ustawEkran({ nazwa: 'menu' }); setUstawienia(false); window.scrollTo(0, 0)
    }
    window.addEventListener('popstate', f)
    return () => window.removeEventListener('popstate', f)
  }, [])
  const [silniki, setSilniki] = useState<{ sf: Sedzia; bot: Bot } | null>(null)
  const [ksiazka, setKsiazka] = useState<Ksiazka | null>(null)
  const [botGotowy, setBotGotowy] = useState(false)
  const [postepBota, setPostepBota] = useState(0)
  const [blad, setBlad] = useState('')

  const [opcje, setOpcje] = useState(() => wczytajOpcje(localStorage))
  const [ustawienia, setUstawienia] = useState(false)
  const zmien = (z: Partial<Opcje>) => { const o = { ...opcje, ...z }; setOpcje(o); zapiszOpcje(localStorage, o) }
  useEffect(() => { document.documentElement.dataset.motyw = opcje.motyw }, [opcje.motyw])
  useEffect(() => { document.documentElement.dataset.animacje = opcje.animacje ? 'tak' : 'nie' }, [opcje.animacje])
  useEffect(() => ustawGlosnosc(opcje.dzwieki ? opcje.glosnosc / 100 : 0), [opcje.dzwieki, opcje.glosnosc])
  useEffect(() => {
    const zdarzenia = ['pointerdown', 'keydown'] as const
    zdarzenia.forEach((z) => window.addEventListener(z, odblokujDzwiek, true))
    return () => zdarzenia.forEach((z) => window.removeEventListener(z, odblokujDzwiek, true))
  }, [])

  useEffect(() => {
    setBotGotowy(false)
    const s = { sf: stockfish(setBlad), bot: maia(() => setBotGotowy(true), setBlad, setPostepBota) }
    setSilniki(s)
    fetch(`${import.meta.env.BASE_URL}debiuty.json`)
      .then((r) => { if (!r.ok) throw new Error(); return r.json() })
      .then(setKsiazka)
      .catch(() => setBlad('Nie udało się pobrać listy debiutów. Sprawdź połączenie i odśwież stronę.'))
    return () => { s.sf.zamknij(); s.bot.zamknij() }
  }, [])

  const menu = () => { if (history.state?.trener) history.go(-history.state.trener); else setEkran({ nazwa: 'menu' }) }
  const graj = (partia: Partia) => setEkran({ nazwa: 'gra', partia })
  const s = silniki && ksiazka ? { ...silniki, ksiazka, botGotowy, postepBota } : null

  const analizuj = (partia: Partia) => { setEkran({ nazwa: 'przeglad', partia }) }

  const tablica = () => analizuj({ id: 'tablica', data: new Date().toISOString(), kolorGracza: 'w', eloBota: wybranaSila(), ruchy: [] })
  const dzial = (d: Dzialy) => { if (d === 'menu') menu(); else if (d === 'tablica') tablica(); else setEkran({ nazwa: d }) }
  const aktywny: Dzialy = ekran.nazwa === 'przeglad' && ekran.partia.id === 'tablica' ? 'tablica' : ekran.nazwa === 'gra' || ekran.nazwa === 'przeglad' ? 'menu' : ekran.nazwa

  let tresc
  if (ekran.nazwa === 'menu') tresc = <Menu sf={s?.sf ?? null} ksiazka={ksiazka} bot={botGotowy && s ? s.bot : null} gotowe={botGotowy && !!s} postep={postepBota} idz={(nazwa) => setEkran({ nazwa })} graj={graj} analizuj={analizuj} tablica={tablica} />
  else if (ekran.nazwa === 'start') tresc = <Start idz={(nazwa) => setEkran({ nazwa })} tablica={tablica} gotowe={!!s} />
  else if (ekran.nazwa === 'zadania') tresc = <Zadania key={wejscie} sf={s?.sf ?? null} motyw={ekran.motyw} doBledow={() => setEkran({ nazwa: 'bledy' })} onMenu={menu} />
  // chess_v2 nie potrzebuje silników, więc nie czeka na ich załadowanie
  else if (ekran.nazwa === 'gra' && ekran.partia.wariant) tresc = <Chess2 key={ekran.partia.id} poczatek={ekran.partia} onMenu={menu} onRewanz={graj} />
  else if (!s) tresc = <Naglowek tytul="Ładuję..." onMenu={menu} />
  else if (ekran.nazwa === 'gra') tresc = <Gra key={ekran.partia.id} s={s} poczatek={ekran.partia} onMenu={menu} onRewanz={graj} onAnaliza={analizuj} onNauka={() => setEkran({ nazwa: 'nauka' })} />
  else if (ekran.nazwa === 'przeglad') tresc = <Przeglad key={ekran.partia.id} s={s} partia={ekran.partia} onMenu={menu} graj={graj} />
  else if (ekran.nazwa === 'nauka') tresc = <Nauka key={wejscie} s={s} onMenu={menu} graj={graj} />
  else if (ekran.nazwa === 'koncowki') tresc = <Koncowki key={wejscie} s={s} onMenu={menu} />
  else if (ekran.nazwa === 'naslepo') tresc = <NaSlepo key={wejscie} onMenu={menu} graj={graj} gotowe={!!s} />
  else if (ekran.nazwa === 'debiuty') tresc = <Debiuty key={wejscie} s={s} onMenu={menu} graj={graj} />
  else tresc = <Bledy key={wejscie} s={s} onMenu={menu} cwicz={(motyw) => setEkran({ nazwa: 'zadania', motyw })} />

  return (
    <OpcjeKontekst value={{ opcje, zmien, otworz: () => setUstawienia(true) }}>
      <div className="aplikacja">
        <Boczny aktywny={aktywny} gotowe={!!s} idz={dzial} ustawienia={() => setUstawienia(true)} />
        <div className="ekran">
          {blad && <p className="alarm globalny">{blad}</p>}
          {tresc}
        </div>
      </div>
      {ustawienia && <Ustawienia zamknij={() => setUstawienia(false)} />}
    </OpcjeKontekst>
  )
}
