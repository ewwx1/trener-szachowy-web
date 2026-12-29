import { useEffect, useMemo, useState } from 'react'
import { Chess } from 'chess.js'
import { KURSY, SCHOWANE, type Grupa, type Kurs, type Wariant } from '../dane/debiuty'
import { przelacz, widoczne } from '../logika/kursy'
import { ilePartii, napisOceny, stronaLinii, type Linia } from '../logika/baza'
import { nazwaDebiutu } from '../logika/ksiazka'
import { zaliczDzien } from '../logika/postep'
import { doPowtorki, karty, kiedy, zapiszWynik } from '../logika/powtorki'
import { odtworz, uciRuchu } from '../logika/szachy'
import type { Partia } from '../logika/partia'
import { Baza, lekcjaZBazy, useBaza, WynikiPartii, type Filtr } from './Baza'
import { wybranaSila } from './Menu'
import { celStrzalki, useKlawisze, usePodglad } from './klawiatura'
import { Plansza } from './Plansza'
import { KOLORY, Naglowek, Podglad, Segment, strzalka, TytulPanelu, useLudzkie, type Silniki, ladujeBota } from './wspolne'

type Tryb = 'poznaj' | 'pamiec'
/** linia: gdy lekcja pochodzi z bazy, a nie z kursu */
export interface Wybor { kurs: Kurs; wariant: Wariant; linia?: Linia }
interface Props { s: Silniki; onMenu: () => void; graj: (p: Partia) => void }

type Widok = 'otwarcia' | 'gambity' | 'baza'
const otwarcie = (...g: Grupa[]) => (k: Kurs) => g.includes(k.grupa)
const DZIALY: Record<'otwarcia' | 'gambity', [string, (k: Kurs) => boolean][]> = {
  otwarcia: [['Białymi', otwarcie('e4', 'd4')], ['Czarnymi', otwarcie('czarne')], ['Pułapki rywali', otwarcie('pulapki')]],
  gambity: [['Białymi', (k) => k.grupa === 'gambity' && k.kolor === 'w'], ['Czarnymi', (k) => k.grupa === 'gambity' && k.kolor === 'b']],
}

export function Debiuty({ s, onMenu, graj }: Props) {
  const [wybor, setWybor] = useState<Wybor | null>(null)
  // lekcja ma własny krok w historii, więc Wstecz wraca z niej na listę
  useEffect(() => {
    const f = (e: PopStateEvent) => { if (e.state?.trener === 1) setWybor(null) }
    window.addEventListener('popstate', f)
    return () => window.removeEventListener('popstate', f)
  }, [])
  const otworz = (w: Wybor) => { if (history.state?.trener === 1) history.pushState({ trener: 2 }, ''); setWybor(w); window.scrollTo(0, 0) }
  const [widok, setWidok] = useState<Widok>('otwarcia')
  const [, odswiez] = useState(0)
  const [filtr, setFiltr] = useState<Filtr>({ zapytanie: '', rodzaj: 'wszystkie' })
  const baza = useBaza()

  if (wybor) return <Lekcja key={wybor.wariant.id} s={s} {...wybor} onWroc={() => { if (history.state?.trener === 2) history.back(); else setWybor(null) }} onMenu={onMenu} graj={graj}
    zmienStrone={wybor.linia && ((k) => setWybor(lekcjaZBazy(wybor.linia!, k)))} />

  const k = karty(localStorage)
  const naLiscie = widoczne(localStorage)
  const zKursow: Wybor[] = naLiscie.flatMap((kurs) => kurs.warianty.map((wariant) => ({ kurs, wariant })))
  const zBazy: Wybor[] = Object.keys(k).filter((id) => id.startsWith('baza:') && doPowtorki(k[id])).flatMap((id) => {
    const linia = baza?.linie.find((l) => l.ruchy === id.slice(7))
    return linia ? [lekcjaZBazy(linia, id[5] as 'w' | 'b')] : []
  })
  const pilne = [...zKursow.filter(({ wariant }) => doPowtorki(k[wariant.id])), ...zBazy]
  const pozycjaListy = (w: Wybor) => {
    const karta = k[w.wariant.id]
    return (
      <button key={w.wariant.id} onClick={() => otworz(w)}>
        <span><b>{w.wariant.nazwa}</b><small>{w.wariant.po}{w.wariant.ryzyko && ', ryzykowny'}</small></span>
        <span className={`status${doPowtorki(karta) ? ' pilne' : ''}`}>{!karta ? 'nowy' : doPowtorki(karta) ? 'do powtórki' : kiedy(karta)}</span>
      </button>
    )
  }

  const schowane = KURSY.filter((x) => !naLiscie.includes(x))
  const kartaKursu = (kurs: Kurs) => {
    const znane = kurs.warianty.filter((w) => k[w.id]).length
    return (
      <details className="karta kurs" key={kurs.id}>
        <summary><span><b>{kurs.nazwa}</b><small>{kurs.dla}</small></span><span className="status">{znane}/{kurs.warianty.length}</span></summary>
        <ol className="plan">{kurs.plan.map((p) => <li key={p}>{p}</li>)}</ol>
        <div className="grupa">{kurs.warianty.map((wariant) => pozycjaListy({ kurs, wariant }))}</div>
        {SCHOWANE.has(kurs.id) && (
          <div className="przyciski"><button onClick={() => { przelacz(localStorage, kurs.id); odswiez((n) => n + 1) }}>{naLiscie.includes(kurs) ? 'Schowaj kurs' : 'Przywróć na listę'}</button></div>
        )}
      </details>
    )
  }

  return (
    <>
      <Naglowek tytul="Debiuty" onMenu={onMenu} />
      <main className="lista">
        <Segment nazwa="Co przeglądasz" wartosc={widok} zmien={setWidok} opcje={[['otwarcia', 'Otwarcia'], ['gambity', 'Gambity'], ['baza', 'Cała baza']]} />
        {widok === 'baza' ? <Baza baza={baza} filtr={filtr} zmien={setFiltr} wybierz={(l) => otworz(lekcjaZBazy(l, stronaLinii(l)))} /> : (
          <>
            {pilne.length > 0 && <section className="karta"><h2>Do powtórki</h2><div className="grupa">{pilne.map(pozycjaListy)}</div></section>}
            {DZIALY[widok].map(([nazwa, pasuje]) => (
              <section key={widok + nazwa}>
                <h2 className="dzial">{nazwa}</h2>
                {naLiscie.filter(pasuje).map(kartaKursu)}
              </section>
            ))}
            {widok === 'otwarcia' && schowane.length > 0 && (
              <details className="schowane">
                <summary>Schowane otwarcia ({schowane.length})</summary>
                {schowane.map(kartaKursu)}
              </details>
            )}
          </>
        )}
      </main>
    </>
  )
}

export function Lekcja({ s, kurs, wariant, linia: zBazy, zmienStrone, onWroc, onMenu, graj, powrot = 'Lista debiutów', naKoniec }: Wybor & Props & {
  onWroc: () => void; zmienStrone?: (k: 'w' | 'b') => void
  /** w planie nauki: inny napis na przycisku powrotu i sygnał po odtworzeniu z pamięci */
  powrot?: string; naKoniec?: () => void
}) {
  const [tryb, setTryb] = useState<Tryb>(() => (karty(localStorage)[wariant.id] ? 'pamiec' : 'poznaj'))
  const [krok, setKrok] = useState(0)
  const [pomylki, setPomylki] = useState(0)
  const [zle, setZle] = useState(false)
  const [zlych, setZlych] = useState(0)
  /** strzałki przejęły prowadzenie: ruch rywala czeka na strzałkę albo „Dalej” */
  const [recznie, setRecznie] = useState(false)
  const [podpowiedz, setPodpowiedz] = useState(false)
  const [wynik, setWynik] = useState<string | null>(null)

  // ruchy wariantu w UCI, z SAN i objaśnieniem
  const linia = useMemo(() => {
    const gra = new Chess()
    return wariant.ruchy.map(([san, dlaczego]) => ({ san, dlaczego, uci: uciRuchu(gra.move(san)) }))
  }, [wariant])
  const pozycja = { ruchy: linia.slice(0, krok).map((r) => r.uci) }
  const gra = odtworz(pozycja)
  const nastepny = linia[krok]
  const moj = !!nastepny && gra.turn() === kurs.kolor
  const ludzkie = useLudzkie(s, tryb === 'poznaj' && nastepny ? gra.fen() : null)

  function odNowa(t: Tryb) {
    setTryb(t); setRecznie(false); setKrok(0); setPomylki(0); setZle(false); setPodpowiedz(false); setWynik(null)
  }

  // ruchy rywala wykonują się same; przy poznawaniu wolniej, żeby było widać swój ruch
  useEffect(() => {
    if (!nastepny || moj || recznie) return
    const t = setTimeout(() => setKrok((k) => k + 1), tryb === 'poznaj' ? 900 : 600)
    return () => clearTimeout(t)
  }, [tryb, krok, recznie]) // eslint-disable-line react-hooks/exhaustive-deps

  function zakoncz() {
    const udane = pomylki === 0
    const karta = zapiszWynik(localStorage, wariant.id, udane)
    naKoniec?.()
    zaliczDzien(localStorage)
    setWynik(`${udane ? 'Cały wariant bez pomyłki.' : `Pomyłki i podpowiedzi: ${pomylki}.`} Powtórka ${kiedy(karta)}.`)
  }
  useEffect(() => { if (tryb === 'pamiec' && !nastepny && wynik === null) zakoncz() }, [krok, tryb]) // eslint-disable-line react-hooks/exhaustive-deps

  function rusz(uci: string) {
    if (!nastepny) return
    if (uci !== nastepny.uci) {
      setZle(true); setZlych((n) => n + 1)
      if (tryb === 'pamiec') setPomylki((p) => p + 1)
      return
    }
    setZle(false); setPodpowiedz(false); setRecznie(false); setKrok(krok + 1)
  }

  // przy poznawaniu strzałki idą po całej linii, ruch po ruchu; z pamięci tylko po tym, co już zagrane
  useKlawisze((e) => {
    const cel = tryb === 'poznaj' ? celStrzalki(e.key, krok, linia.length) : null
    if (cel === null) return false
    setRecznie(true); setZle(false); setKrok(cel)
    return true
  })
  const [ogladany, wroc] = usePodglad(tryb === 'pamiec' ? krok : 0, `${tryb}:${krok}`)

  const zagrajZBotem = () => graj({
    id: crypto.randomUUID(), data: new Date().toISOString(), kolorGracza: kurs.kolor, eloBota: wybranaSila(),
    ruchy: linia.map(({ uci, san }) => ({ uci, san })),
  })

  const strzalki = nastepny && moj && (tryb === 'poznaj' || podpowiedz) ? [strzalka(nastepny.uci, KOLORY.najlepszy)] : []
  if (tryb === 'poznaj' && ludzkie[0] && moj && ludzkie[0].uci.slice(0, 4) !== nastepny.uci.slice(0, 4))
    strzalki.push(strzalka(ludzkie[0].uci, KOLORY.ludzki))
  const poprzedni = krok > 0 ? linia[krok - 1] : null
  // po odpowiedzi rywala zostaje też objaśnienie Twojego ruchu
  const twoj = moj && krok > 1 ? linia[krok - 2] : null
  // "Wstecz" cofa do Twojego poprzedniego ruchu, bo ruch rywala i tak zagrałby się sam
  const pierwszy = kurs.kolor === 'w' ? 0 : 1
  const wczesniej = Math.max(pierwszy, krok - (moj || (krok - pierwszy) % 2 === 0 ? 2 : 1))

  return (
    <>
      <Naglowek tytul={wariant.nazwa} onMenu={onMenu}><button onClick={onWroc}>{powrot}</button></Naglowek>
      <main className="nauka" data-krok={krok} data-tryb={tryb} data-nastepny={nastepny?.uci ?? ''}>
        <div className="srodek">
          <Plansza fen={ogladany === null ? gra.fen() : odtworz({ ruchy: pozycja.ruchy.slice(0, ogladany) }).fen()} orientacja={kurs.kolor === 'w' ? 'white' : 'black'}
            aktywna={moj && ogladany === null} onRuch={rusz} ostatni={ogladany === null ? poprzedni?.uci : linia[ogladany - 1]?.uci} strzalki={ogladany === null ? strzalki : []}
            reakcja={wynik && pomylki === 0 ? { typ: 'dobrze', nr: wariant.id } : zle ? { typ: 'zle', nr: zlych } : undefined} />
        </div>
        <aside>
          <TytulPanelu tytul={wariant.nazwa}><button onClick={onWroc}>{powrot}</button></TytulPanelu>
          <Segment nazwa="Tryb nauki" wartosc={tryb} zmien={odNowa} opcje={[['poznaj', 'Poznaj'], ['pamiec', 'Z pamięci']]} />
          <p className="debiut">{nazwaDebiutu(s.ksiazka, pozycja) || wariant.nazwa}</p>
          {wariant.ryzyko && <p className="uwaga">{wariant.uwaga ?? 'Ryzykowny gambit: silnik ocenia go gorzej niż spokojną grę. Dobry w szybkich partiach, słabszy przeciw komuś, kto zna odpowiedź.'}</p>}
          {zBazy && zmienStrone && (
            <div className="z-bazy">
              <Segment nazwa="Uczę się grać" wartosc={kurs.kolor} zmien={zmienStrone} opcje={[['w', 'Uczę się białymi'], ['b', 'Uczę się czarnymi']]} />
              {zBazy.ocena !== undefined && <p>Ocena silnika na końcu linii: <b>{napisOceny(zBazy.ocena)}</b> <span className="uwaga">(plus = lepiej dla białych)</span></p>}
              {ilePartii(zBazy) > 0 && <WynikiPartii l={zBazy} />}
              <p className="uwaga">Opisy ruchów mówią tylko, co widać na planszy. Objaśnienia planów są w kursach.</p>
            </div>
          )}
          <div className="postep" role="progressbar" aria-valuenow={krok} aria-valuemin={0} aria-valuemax={linia.length}><span style={{ width: `${(100 * krok) / linia.length}%` }} /></div>
          <div className="werdykt" aria-live="polite">
            {tryb === 'poznaj' ? (
              <>
                {twoj && <p className="bylo"><b>{twoj.san}</b>: {twoj.dlaczego}</p>}
                {poprzedni && <p className="bylo"><b>{poprzedni.san}</b>: {poprzedni.dlaczego}</p>}
                {nastepny ? (moj ? <p><span className="tryb">Twój następny ruch</span><br /><b>{nastepny.san}</b>: {nastepny.dlaczego}</p> : recznie ? <p><span className="tryb">Rywal zagra</span><br /><b>{nastepny.san}</b>: {nastepny.dlaczego}</p> : <p><b>Rywal odpowiada...</b></p>)
                  : <p className="dobrze">Koniec wariantu. Teraz odtwórz go z pamięci.</p>}
                {zle && <p className="zle">W tym wariancie gra się {nastepny?.san}.</p>}
              </>
            ) : (
              <>
                {ogladany !== null && <Podglad wroc={wroc} />}
                {wynik ? <p className="dobrze">{wynik}</p> : <p><b>{moj ? 'Twój ruch.' : 'Rywal gra...'}</b> Odtwórz wariant z pamięci.</p>}
                {zle && <p className="zle">To nie ten ruch. Spróbuj jeszcze raz.</p>}
                {podpowiedz && nastepny && <p><b>{nastepny.san}</b>: {nastepny.dlaczego}</p>}
                {!podpowiedz && !zle && poprzedni && <p className="bylo"><b>{poprzedni.san}</b>: {poprzedni.dlaczego}</p>}
              </>
            )}
            <div className="przyciski">
              {tryb === 'poznaj' && <button disabled={krok <= pierwszy} onClick={() => { setKrok(wczesniej); setZle(false) }}>Wstecz</button>}
              {tryb === 'poznaj' && nastepny && <button disabled={!moj && !recznie} className="glowny" onClick={() => { setRecznie(false); setKrok(krok + 1); setZle(false) }}>Dalej</button>}
              {tryb === 'poznaj' && !nastepny && <button className="glowny" onClick={() => odNowa('pamiec')}>Odtwórz z pamięci</button>}
              {tryb === 'pamiec' && moj && !podpowiedz && <button onClick={() => { setPodpowiedz(true); setPomylki((p) => p + 1) }}>Podpowiedź</button>}
              {tryb === 'pamiec' && <button onClick={() => odNowa('pamiec')}>Od początku</button>}
              {naKoniec && wynik && <button className="glowny" onClick={onWroc}>{powrot}</button>}
              {!nastepny && !naKoniec && <button onClick={zagrajZBotem} disabled={!s.botGotowy}>{s.botGotowy ? 'Graj dalej z botem' : ladujeBota(s.postepBota)}</button>}
            </div>
          </div>
          {tryb === 'poznaj' && ludzkie.length > 0 && (
            <div className="ludzie">
              <p><i style={{ background: KOLORY.ludzki }} />Tu ludzie na Twoim poziomie grają (partie z Lichess albo prognoza Maia-3):</p>
              <ul>{ludzkie.map((r) => <li key={r.uci}><b>{r.san}</b><span style={{ width: `${r.p * 100}%` }} /><em>{Math.round(r.p * 100)}%</em></li>)}</ul>
            </div>
          )}
        </aside>
      </main>
    </>
  )
}
