// Dział „Na ślepo”: dwa krótkie ćwiczenia i partia z botem bez widocznych figur.
import { useState } from 'react'
import { Chessboard } from 'react-chessboard'
import { KURSY } from '../dane/debiuty'
import { poPolsku, pytaniePamieci, pytaniePola, slownie, type PytaniePamieci, type PytaniePola } from '../logika/naslepo'
import { PLANSZE } from '../logika/opcje'
import type { Partia } from '../logika/partia'
import { wczytajPartie } from '../logika/zapis'
import { wynikPartii, szacunekChessCom } from '../logika/partia'
import { Chess } from 'chess.js'
import { wybranaSila } from './Menu'
import { useOpcje } from './Ustawienia'
import { Naglowek, Segment } from './wspolne'

const PYTAN_POLA = 10
const PYTAN_PAMIECI = 5

/** Czyta po polsku, jeśli przeglądarka ma czym. */
export function powiedz(tekst: string, dopisz = false) {
  if (!('speechSynthesis' in window)) return
  if (!dopisz) speechSynthesis.cancel()
  const w = new SpeechSynthesisUtterance(tekst)
  w.lang = 'pl-PL'
  speechSynthesis.speak(w)
}

export function NaSlepo({ onMenu, graj, gotowe }: { onMenu: () => void; graj: (p: Partia) => void; gotowe: boolean }) {
  const [cwiczenie, setCwiczenie] = useState<'pola' | 'pamiec' | null>(null)
  const [kolor, setKolor] = useState<'w' | 'b'>('w')
  const przerwana = wczytajPartie(localStorage).find((p) => p.naslepo && !wynikPartii(p))
  const sila = wybranaSila()
  const nowa = () => graj({ id: crypto.randomUUID(), data: new Date().toISOString(), kolorGracza: kolor, eloBota: sila, ruchy: [], naslepo: { podglady: 0 } })

  const wroc = () => setCwiczenie(null)
  if (cwiczenie === 'pola') return <Pola wroc={wroc} onMenu={onMenu} />
  if (cwiczenie === 'pamiec') return <Pamiec wroc={wroc} onMenu={onMenu} />
  return (
    <>
      <Naglowek tytul="Na ślepo" onMenu={onMenu} />
      <main className="lista naslepo">
        <p className="uwaga">Dodatek dla zabawy, poza planem nauki. Zacznij od dwóch krótkich ćwiczeń, potem zagraj.</p>
        <section className="karta">
          <h2>1. Pola</h2>
          <p>{PYTAN_POLA} szybkich pytań o kolor pola i skoki skoczka, bez planszy.</p>
          <button className="glowny" onClick={() => setCwiczenie('pola')}>Ćwicz pola</button>
        </section>
        <section className="karta">
          <h2>2. Pamięć ruchów</h2>
          <p>Dostajesz ruchy z debiutu i wskazujesz na pustej planszy, gdzie stoi figura. Od 4 do 8 ruchów.</p>
          <button className="glowny" onClick={() => setCwiczenie('pamiec')}>Ćwicz pamięć</button>
        </section>
        <section className="karta">
          <h2>3. Partia z botem</h2>
          <p>Pusta plansza. Klikasz pola albo wpisujesz ruch, bot mówi swój. Siła jak w „Graj” (ok. {szacunekChessCom(sila)}), bez zegara.</p>
          <Segment nazwa="Twój kolor" wartosc={kolor} zmien={setKolor} opcje={[['w', 'Białe'], ['b', 'Czarne']]} />
          <button className="glowny" disabled={!gotowe} onClick={nowa}>Zagraj na ślepo</button>
          {przerwana && <button disabled={!gotowe} onClick={() => graj(przerwana)}>Wróć do przerwanej</button>}
        </section>
      </main>
    </>
  )
}

interface Cwiczenie { wroc: () => void; onMenu: () => void }

function Wynik({ dobre, z, jeszcze, wroc }: { dobre: number; z: number; jeszcze: () => void; wroc: () => void }) {
  return (
    <>
      <p className="ocena">Wynik: <b>{dobre} z {z}</b>.</p>
      <div className="przyciski"><button className="glowny" onClick={jeszcze}>Jeszcze raz</button><button onClick={wroc}>Lista ćwiczeń</button></div>
    </>
  )
}

function Pola({ wroc, onMenu }: Cwiczenie) {
  const [nr, setNr] = useState(0)
  const [dobre, setDobre] = useState(0)
  const [pytanie, setPytanie] = useState<PytaniePola>(() => pytaniePola(0))
  const [poprzednie, setPoprzednie] = useState('')
  function odpowiedz(i: number) {
    const ok = i === pytanie.dobra
    setDobre(dobre + Number(ok))
    setPoprzednie(ok ? 'Dobrze.' : `Źle. ${pytanie.tresc} ${pytanie.odpowiedzi[pytanie.dobra]}.`)
    setNr(nr + 1)
    setPytanie(pytaniePola(nr + 1))
  }
  const jeszcze = () => { setNr(0); setDobre(0); setPoprzednie(''); setPytanie(pytaniePola(0)) }
  return (
    <>
      <Naglowek tytul="Pola" onMenu={onMenu} />
      <main className="lista naslepo cwiczenie">
        <section className="karta">
          {nr < PYTAN_POLA ? (
            <>
              <small>Pytanie {nr + 1} z {PYTAN_POLA}</small>
              <p className="pytanie">{pytanie.tresc}</p>
              <div className="przyciski">{pytanie.odpowiedzi.map((o, i) => <button key={o} onClick={() => odpowiedz(i)}>{o}</button>)}</div>
            </>
          ) : <Wynik dobre={dobre} z={PYTAN_POLA} jeszcze={jeszcze} wroc={wroc} />}
          <p role="status">{poprzednie}</p>
        </section>
        {nr < PYTAN_POLA && <button onClick={wroc}>Lista ćwiczeń</button>}
      </main>
    </>
  )
}

const LINIE = KURSY.flatMap((k) => k.warianty.map((w) => w.ruchy.map((r) => r[0])))
const losujPamiec = (nr: number) => pytaniePamieci(LINIE[Math.floor(Math.random() * LINIE.length)], nr < 2 ? 4 : nr < 4 ? 6 : 8)

/** Para ruchów z numerem, w polskim zapisie. */
const zapisRuchow = (ruchy: string[]) => ruchy.map((r, i) => `${i % 2 ? '' : `${i / 2 + 1}. `}${poPolsku(r)}`).join(' ')

function czytajRuchy(ruchy: string[]) {
  const gra = new Chess()
  powiedz(ruchy.map((r) => slownie(gra.move(r))).join('. '))
}

function Pamiec({ wroc, onMenu }: Cwiczenie) {
  const { opcje } = useOpcje()
  const [nr, setNr] = useState(0)
  const [dobre, setDobre] = useState(0)
  const [pytanie, setPytanie] = useState<PytaniePamieci>(() => losujPamiec(0))
  const [klik, setKlik] = useState<string | null>(null)
  function wskaz(pole: string) {
    if (klik) return
    setKlik(pole)
    setDobre(dobre + Number(pole === pytanie.pole))
  }
  function dalej() {
    setNr(nr + 1)
    setKlik(null)
    setPytanie(losujPamiec(nr + 1))
  }
  const jeszcze = () => { setNr(0); setDobre(0); setKlik(null); setPytanie(losujPamiec(0)) }
  return (
    <>
      <Naglowek tytul="Pamięć ruchów" onMenu={onMenu} />
      <main className="lista naslepo cwiczenie">
        <section className="karta">
          {nr < PYTAN_PAMIECI ? (
            <>
              <small>Pytanie {nr + 1} z {PYTAN_PAMIECI}</small>
              <p className="zapis-ruchow">{zapisRuchow(pytanie.ruchy)}</p>
              <button onClick={() => czytajRuchy(pytanie.ruchy)}>Przeczytaj na głos</button>
              <p className="pytanie">Gdzie stoi {pytanie.figura}?</p>
              <div className="plansza-cwiczenia">
                <Chessboard options={{
                  id: 'slepa', position: '8/8/8/8/8/8/8/8', allowDragging: false, showNotation: opcje.wspolrzedne,
                  lightSquareStyle: { backgroundColor: PLANSZE[opcje.plansza].jasne },
                  darkSquareStyle: { backgroundColor: PLANSZE[opcje.plansza].ciemne },
                  squareStyles: klik ? { [klik]: { backgroundColor: '#d5423c' }, [pytanie.pole]: { backgroundColor: '#4f9e3a' } } : {},
                  onSquareClick: ({ square }) => wskaz(square),
                }} />
              </div>
              {klik && (
                <>
                  <p role="status">{klik === pytanie.pole ? 'Dobrze.' : `Źle, to ${pytanie.pole}.`}</p>
                  <button className="glowny" onClick={dalej}>Dalej</button>
                </>
              )}
            </>
          ) : <Wynik dobre={dobre} z={PYTAN_PAMIECI} jeszcze={jeszcze} wroc={wroc} />}
        </section>
        {nr < PYTAN_PAMIECI && <button onClick={wroc}>Lista ćwiczeń</button>}
      </main>
    </>
  )
}
