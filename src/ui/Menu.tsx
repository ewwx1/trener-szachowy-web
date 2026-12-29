import { useEffect, useMemo, useRef, useState } from 'react'
import { defaultPieces } from 'react-chessboard'
import { KURSY } from '../dane/debiuty'
import { pobierzPartie } from '../logika/chessCom'
import { nazwaDebiutu, type Ksiazka } from '../logika/ksiazka'
import { NAZWY, type Etykieta } from '../logika/ocena'
import { PLANSZE } from '../logika/opcje'
import { bezOceny, szacunekChessCom, wynikPartii, zChessCom, type Partia } from '../logika/partia'
import { kopia, przywroc, seria } from '../logika/postep'
import { karty } from '../logika/powtorki'
import { odmiana } from '../logika/przeglad'
import { odtworz } from '../logika/szachy'
import { wczytajZadania } from '../logika/zadania'
import { dodajPartie, dopiszOcene, kolejka, uzupelnijPartie, wczytajBledy, wczytajPartie, wczytajPartieV2, type Blad } from '../logika/zapis'
import { czytajKod, nowaPartiaZnajomych, nowyKod } from '../logika/znajomi'
import { MAX_DODATEK, MAX_MINUT, MIN_MINUT, nowyZegar } from '../logika/zegar'
import type { Bot, Sedzia } from '../silniki/przegladarka'
import { zalegle } from './Boczny'
import { Poziom } from './Elo'
import { eksportuj } from './Gra'
import { Ikona } from './Ikona'
import { useTeoria } from './Teoria'
import { useOpcje } from './Ustawienia'
import { ELO_GRACZA, Segment, useOcenyPoPartii, ladujeBota } from './wspolne'
import { Znaczek } from './Znaczek'

const TEMPA: [string, [number, number][]][] = [
  ['Bullet', [[1, 0], [1, 1]]], ['Blitz', [[3, 0], [3, 2], [5, 0], [5, 5]]], ['Rapid', [[10, 0], [15, 10], [20, 0]]],
]
const USTAWIENIA = 'trener.ustawienia'

export type Cel = 'start' | 'zadania' | 'debiuty' | 'bledy' | 'nauka' | 'koncowki' | 'naslepo'
interface Props { sf: Sedzia | null; bot: Bot | null; ksiazka: Ksiazka | null; gotowe: boolean; postep: number; idz: (c: Cel) => void; graj: (p: Partia) => void; analizuj: (p: Partia) => void; tablica: () => void }

interface Ustawienia { kolor: 'w' | 'b' | 'los'; chessCom: number; zZegarem: boolean; minuty: number; dodatek: number; sprawdzian: boolean; nick: string }

function wczytajUstawienia(): Ustawienia {
  const domyslne: Ustawienia = { kolor: 'w', chessCom: 1000, zZegarem: true, minuty: 10, dodatek: 0, sprawdzian: false, nick: '' }
  try { return { ...domyslne, ...JSON.parse(localStorage.getItem(USTAWIENIA) ?? '{}') } } catch { return domyslne }
}

/** Siła bota wybrana w menu, w skali Lichess. */
export const wybranaSila = () => zChessCom(wczytajUstawienia().chessCom)

export function Menu({ sf, bot, ksiazka, gotowe, postep, idz, graj, analizuj, tablica }: Props) {
  const [u, setU] = useState(wczytajUstawienia)
  const { otworz } = useOpcje()
  const [komunikat, setKomunikat] = useState('')
  const [czasOtwarty, setCzasOtwarty] = useState<boolean | null>(null) // null = zależy od wybranego czasu
  const [wszystkie, setWszystkie] = useState(false)
  const plik = useRef<HTMLInputElement>(null)
  const zmien = (z: Partial<Ustawienia>) => {
    const nowe = { ...u, ...z }
    setU(nowe)
    localStorage.setItem(USTAWIENIA, JSON.stringify(nowe))
  }

  const [partie, setPartie] = useState(() => wczytajPartie(localStorage))
  // partie, po których od razu był rewanż albo wyjście, nie zdążyły dostać karty z teorii
  const bezTeorii = partie.slice(0, 10).find((p) => !p.teoria && p.ruchy.length > 0 && wynikPartii(p) && !bezOceny(p))
  // to samo z ocenami po partii bez podpowiedzi
  const doOceny = partie.find((p, i) => (i < 10 || p.chessCom) && bezOceny(p) > 0)
  const czekajaZChessCom = partie.filter((p) => p.chessCom && bezOceny(p) > 0).length
  const [pobieram, setPobieram] = useState(false)
  const [oImporcie, setOImporcie] = useState('')
  async function importuj() {
    setPobieram(true)
    setOImporcie('')
    try {
      const nowe = await pobierzPartie(u.nick)
      const ile = dodajPartie(localStorage, nowe)
      setPartie(wczytajPartie(localStorage))
      setOImporcie(ile ? `Dodane: ${odmiana(ile, 'partia', 'partie', 'partii')}.`
        : nowe.length ? 'Nie ma nowych partii.' : 'Nie znalazłem partii rapid ani blitz z ostatnich miesięcy.')
    } catch (e) {
      setOImporcie(e instanceof Error ? e.message : String(e))
    }
    setPobieram(false)
  }
  useOcenyPoPartii(sf, ksiazka, doOceny, (i, o) => { try { dopiszOcene(localStorage, doOceny!, i, o) } catch { /* pełna pamięć */ } setPartie(wczytajPartie(localStorage)) })
  useTeoria(sf, ksiazka, bezTeorii, (teoria) => { uzupelnijPartie(localStorage, bezTeorii!.id, { teoria }); setPartie(wczytajPartie(localStorage)) })
  const wlasny = u.zZegarem && !TEMPA.some(([, t]) => t.some(([m, d]) => m === u.minuty && d === u.dodatek))
  const przerwana = partie.find((p) => !wynikPartii(p))
  const reszta = partie.filter((p) => p !== przerwana && p.ruchy.length)
  const k = karty(localStorage)
  const bledy = wczytajBledy(localStorage)
  const { bledy: bledyDoPowtorki, debiuty: debiutyDoPowtorki } = zalegle()
  const doPoprawienia = kolejka(localStorage)[0]
  const warianty = KURSY.flatMap((x) => x.warianty)
  const zBazy = Object.keys(k).filter((id) => id.startsWith('baza:'))
  const znane = warianty.filter((w) => k[w.id]).length + zBazy.length
  const zadania = wczytajZadania(localStorage)
  const dni = seria(localStorage)
  const eloBota = zChessCom(u.chessCom)
  const skonczone = partie.filter((p) => !p.chessCom && p.ruchy.length > 10 && wynikPartii(p)).slice(0, 3)
  const czasNaSprawdzian = !u.sprawdzian && skonczone.length === 3 && skonczone.every((p) => !p.sprawdzian)

  function nowaPartia() {
    graj({
      id: crypto.randomUUID(), data: new Date().toISOString(), eloBota, ruchy: [],
      kolorGracza: u.kolor === 'los' ? (Math.random() < 0.5 ? 'w' : 'b') : u.kolor,
      zegar: u.zZegarem ? nowyZegar(u.minuty, u.dodatek) : undefined, sprawdzian: u.sprawdzian || undefined,
    })
  }

  const [kod, setKod] = useState('')
  const [dolaczam, setDolaczam] = useState(false)
  const [bladKodu, setBladKodu] = useState('')

  const przerwanaV2 = wczytajPartieV2(localStorage).find((p) => !wynikPartii(p))

  function utworzGre(wariant?: 'chess_v2') {
    graj(nowaPartiaZnajomych(
      { kod: nowyKod(), rola: 'a', gracz: crypto.randomUUID(), nr: 0, kolorA: u.kolor === 'los' ? (Math.random() < 0.5 ? 'w' : 'b') : u.kolor },
      u.zZegarem ? nowyZegar(u.minuty, u.dodatek) : undefined, ELO_GRACZA, wariant,
    ))
  }

  async function dolaczDoGry() {
    const k = czytajKod(kod)
    if (!k) return setBladKodu('Kod ma 6 znaków (litery i cyfry).')
    // własna niedokończona gra o tym kodzie: wracamy do niej
    const zapisana = [...partie, ...wczytajPartieV2(localStorage)].find((p) => p.znajomy?.kod === k && !wynikPartii(p))
    if (zapisana) return graj(zapisana)
    setBladKodu('')
    setDolaczam(true)
    try {
      const { dolacz } = await import('../siec/dolacz')
      const p = await dolacz(k, ELO_GRACZA)
      if (zywe.current) graj(p)
    } catch (e) {
      if (zywe.current) setBladKodu(e instanceof Error ? e.message : String(e))
    }
    if (zywe.current) setDolaczam(false)
  }
  const zywe = useRef(true)
  useEffect(() => { zywe.current = true; return () => { zywe.current = false } }, [])

  function zapiszKopie() {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([kopia(localStorage)], { type: 'application/json' }))
    a.download = `trener-postepy-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
  }

  async function wczytajKopie(f: File) {
    try {
      przywroc(localStorage, await f.text())
      location.reload()
    } catch (e) {
      setKomunikat(e instanceof SyntaxError || !(e instanceof Error) ? 'To nie jest kopia postępów z tej aplikacji.' : e.message)
    }
  }

  const doZrobienia = debiutyDoPowtorki + bledyDoPowtorki
  const naDzis = doZrobienia ? `Na dziś: ${odmiana(doZrobienia, 'powtórka', 'powtórki', 'powtórek')}` : bledy.length || znane ? 'Powtórki zrobione' : 'Zacznij od partii z botem'
  const rywal = szacunekChessCom(eloBota)

  return (
    <main className="menu">
      <header>
        <div>
          <h1><button className="na-start" onClick={() => idz('start')}>Trener szachowy<Ikona nazwa="dalej" /></button></h1>
          <p>{naDzis}{dni > 0 && `, ${dni} ${dni === 1 ? 'dzień' : 'dni'} z rzędu`}</p>
        </div>
        <button className="do-ustawien" onClick={otworz} aria-label="Ustawienia"><Ikona nazwa="ustawienia" /></button>
      </header>

      <div className={`menu-siatka${przerwana ? ' jest-przerwana' : ''}`}>
        <Stol przerwana={przerwana} blad={doPoprawienia} ile={bledyDoPowtorki} ostatnia={reszta[0]} gotowe={gotowe}
          graj={graj} analizuj={analizuj} popraw={() => idz('bledy')} />
        <section className="karta graj">
          <h2>Zagraj z botem</h2>
          <h3 id="tempo">Tempo</h3>
          <div className="tempa" role="radiogroup" aria-labelledby="tempo">
            {TEMPA.map(([nazwa, tempa]) => (
              <div key={nazwa}>
                <span>{nazwa}</span>
                {tempa.map(([m, d]) => (
                  <button key={`${m}+${d}`} role="radio" aria-checked={u.zZegarem && u.minuty === m && u.dodatek === d}
                    onClick={() => { setCzasOtwarty(null); zmien({ zZegarem: true, minuty: m, dodatek: d }) }}>{m} + {d}</button>
                ))}
              </div>
            ))}
            <div>
              <span />
              <button role="radio" className="bez-zegara" aria-checked={!u.zZegarem} onClick={() => zmien({ zZegarem: false })}>Bez zegara</button>
            </div>
          </div>
          <details className="wlasny-czas" open={czasOtwarty ?? wlasny}>
            <summary onClick={(e) => { e.preventDefault(); setCzasOtwarty(!(czasOtwarty ?? wlasny)) }}>Własny czas{wlasny && `: ${u.minuty} + ${u.dodatek}`}</summary>
            <div className="wlasne">
              <label>Minuty ({MIN_MINUT}-{MAX_MINUT})
                <input type="number" min={MIN_MINUT} max={MAX_MINUT} value={u.minuty || ''} onChange={(e) => { setCzasOtwarty(true); zmien({ zZegarem: true, minuty: Number(e.target.value) }) }}
                  onBlur={() => zmien({ minuty: nowyZegar(u.minuty, 0).minuty })} />
              </label>
              <label>Dodatek w sekundach (0-{MAX_DODATEK})
                <input type="number" min={0} max={MAX_DODATEK} value={u.dodatek} onChange={(e) => { setCzasOtwarty(true); zmien({ zZegarem: true, dodatek: Number(e.target.value) }) }}
                  onBlur={() => zmien({ dodatek: nowyZegar(1, u.dodatek).dodatek })} />
              </label>
            </div>
          </details>

          <h3>Twój kolor</h3>
          <Segment nazwa="Twój kolor" wartosc={u.kolor} zmien={(kolor) => zmien({ kolor })}
            opcje={[['w', 'Białe'], ['b', 'Czarne'], ['los', 'Losowo']]} />

          <h3>Pomoc w partii</h3>
          <Segment nazwa="Pomoc w partii" wartosc={u.sprawdzian ? 'bez' : 'zywo'} zmien={(x) => zmien({ sprawdzian: x === 'bez' })}
            opcje={[['zywo', 'Ocena na żywo'], ['bez', 'Bez podpowiedzi']]} />
          {u.sprawdzian ? <p className="uwaga">Jak na chess.com: bez ocen, wskazówek i cofania. Błędy zobaczysz po partii.</p>
            : czasNaSprawdzian && <p className="uwaga">Ostatnie 3 partie grałeś z oceną na żywo. Zagraj jedną bez podpowiedzi.</p>}

          <h3 className="z-wartoscia"><span>Siła bota <small>w skali chess.com</small></span><b>ok. {rywal}</b></h3>
          <input type="range" min={400} max={1700} step={50} value={u.chessCom} onChange={(e) => zmien({ chessCom: Number(e.target.value) })} style={{ '--ile': `${(u.chessCom - 400) / 13}%` } as React.CSSProperties} aria-label="Siła bota" aria-valuetext={`ok. ${rywal} na chess.com`} />
          {u.chessCom < 650 && <p className="uwaga">Na tak niskim poziomie dokładność modelu nie jest sprawdzona.</p>}
          <button className="glowny duzy" onClick={nowaPartia} disabled={!gotowe}>{gotowe ? 'Zagraj' : ladujeBota(postep)}</button>
          {!gotowe && <p className="uwaga">Za pierwszym razem przeglądarka pobiera ok. 60 MB, więc może to chwilę potrwać.</p>}

          <div className="ze-znajomym">
            <h3>Ze znajomym</h3>
            <button onClick={() => utworzGre()} disabled={!gotowe}>Utwórz kod</button>
            <form onSubmit={(e) => { e.preventDefault(); void dolaczDoGry() }}>
              <input type="text" value={kod} onChange={(e) => setKod(e.target.value.toUpperCase())} maxLength={8} placeholder="Kod od znajomego" aria-label="Kod od znajomego" autoCapitalize="characters" autoComplete="off" spellCheck={false} />
              <button type="submit" disabled={!gotowe || dolaczam || !kod.trim()}>{dolaczam ? 'Łączę...' : 'Dołącz'}</button>
            </form>
            {bladKodu && <p className="alarm">{bladKodu}</p>}
            <p className="uwaga">Tempo i kolor jak wyżej. Obaj widzicie oceny ruchów. Nie ma wskazówek ani cofania.</p>
            <button onClick={() => utworzGre('chess_v2')} disabled={!gotowe}>Utwórz kod do chess_v2</button>
            <p className="uwaga">chess_v2: każdy dostaje ukrytą dziwną postać i pionka, który jest hetmanem. Bez ocen, bo silnik ich nie zna. Znajomy wpisuje kod w to samo pole.</p>
            {przerwanaV2 && <button onClick={() => graj(przerwanaV2)}>Wróć do partii chess_v2 ({przerwanaV2.znajomy!.kod})</button>}
          </div>
        </section>

        <section className="karta trening">
          <h2>Trening</h2>
          <div className="dzialy">
            <Dzial ikona="nauka" nazwa="Nauka" idz={() => idz('nauka')} opis="Plan na 30 minut i Twój postęp" />
            <Dzial ikona="koncowki" nazwa="Końcówki" idz={() => idz('koncowki')} opis="Na wygraną, na remis i rozwinięte" />
            <Dzial ikona="naslepo" nazwa="Na ślepo" idz={() => idz('naslepo')} opis="Ćwiczenia i partia bez figur" />
            <Dzial ikona="debiuty" nazwa="Debiuty" ile={debiutyDoPowtorki} idz={() => idz('debiuty')}
              opis={debiutyDoPowtorki ? 'Warianty czekają na powtórkę' : znane ? `Poznane warianty: ${znane}` : `${odmiana(KURSY.length, 'kurs', 'kursy', 'kursów')} i pełna baza`} />
            <Dzial ikona="bledy" nazwa="Moje błędy" ile={bledyDoPowtorki} idz={() => idz('bledy')}
              opis={bledyDoPowtorki ? 'Błędy i zejścia z teorii z partii' : bledy.length ? 'Na teraz wszystko poprawione' : 'Pojawią się po partiach'} />
            <Dzial ikona="zadania" nazwa="Zadania" idz={() => idz('zadania')}
              opis={zadania.rozwiazane ? `Twój ranking: ${Math.round(zadania.rating)}` : 'Taktyka na Twoim poziomie'} />
            <Dzial ikona="analiza" nazwa="Analiza" wylaczony={!gotowe} opis="Swobodna tablica z silnikiem" idz={tablica} />
          </div>
        </section>
      </div>

      <section className="karta z-chesscom">
        <h2>Twoje partie z chess.com</h2>
        <p className="uwaga">Pobieram do 10 ostatnich partii rapid i blitz. Silnik ocenia w nich Twoje ruchy, a błędy trafiają do „Moich błędów”.</p>
        <form onSubmit={(e) => { e.preventDefault(); void importuj() }}>
          <input type="text" value={u.nick} onChange={(e) => zmien({ nick: e.target.value })} maxLength={30} placeholder="Twój nick" aria-label="Twój nick na chess.com" autoCapitalize="off" autoComplete="off" spellCheck={false} />
          <button type="submit" disabled={pobieram || !u.nick.trim()}>{pobieram ? 'Pobieram...' : 'Pobierz partie'}</button>
        </form>
        {oImporcie && <p role="status">{oImporcie}</p>}
        {czekajaZChessCom > 0 && <p className="uwaga" role="status">Oceniam, zostało {odmiana(czekajaZChessCom, 'partia', 'partie', 'partii')}{doOceny?.chessCom && ` (w tej ruchów: ${bezOceny(doOceny)})`}. Trwa to, gdy ta strona jest otwarta. Po powrocie zaczyna od miejsca, w którym stanęło.</p>}
      </section>

      <Poziom bot={bot} key={partie.length} />

      {reszta.length > 0 && (
        <section className="karta">
          <h2>Ostatnie partie</h2>
          <ul className="partie">
            {reszta.slice(0, wszystkie ? 100 : 5).map((p) => {
              const w = wynikPartii(p)
              const stan = !w ? 'przerwana' : w.wynik === '1/2-1/2' ? 'remis' : (w.wynik === '1-0') === (p.kolorGracza === 'w') ? 'wygrana' : 'przegrana'
              const napis = stan[0].toUpperCase() + stan.slice(1)
              const debiut = ksiazka && nazwaDebiutu(ksiazka, { ruchy: p.ruchy.slice(0, 24).map((r) => r.uci) })
              return (
                <li key={p.id}>
                  <button className="partia" onClick={() => (w ? analizuj(p) : graj(p))} disabled={!gotowe} aria-label={`${w ? 'Analiza partii' : 'Graj dalej'}: ${stan}, ${opisPartii(p)}`}>
                    <span className={`wynik ${stan}`} aria-hidden>{{ przerwana: '…', remis: '=', wygrana: '+', przegrana: '−' }[stan]}</span>
                    <span><b>{napis}{w && `, ${w.powod}`}</b><small>{debiut || opisPartii(p)}</small></span>
                    <span className="status">{debiut ? opisPartii(p) : ''}<small>{new Date(p.data).toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' })}</small></span>
                    <Ikona nazwa="dalej" />
                  </button>
                  <button className="pgn" onClick={() => eksportuj(p)} aria-label="Pobierz PGN">PGN</button>
                </li>
              )
            })}
          </ul>
          {reszta.length > 5 && <button className="wiecej" onClick={() => setWszystkie(!wszystkie)}>{wszystkie ? 'Pokaż mniej' : `Pokaż wszystkie (${reszta.length})`}</button>}
        </section>
      )}

      <footer>
        <p className="uwaga">Postępy są zapisane w tej przeglądarce. Wyczyszczenie danych je usuwa, więc co jakiś czas zrób kopię.</p>
        <div className="przyciski">
          <button onClick={zapiszKopie}>Zapisz kopię postępów</button>
          <button onClick={() => plik.current!.click()}>Wczytaj kopię</button>
          <input ref={plik} type="file" accept="application/json" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void wczytajKopie(f) }} />
        </div>
        {komunikat && <p className="alarm">{komunikat}</p>}
        <p className="uwaga">Zadania i nazwy debiutów: Lichess (CC0). Silnik: Stockfish (GPL-3.0). Bot: Maia-3 (AGPL-3.0). <a href="https://github.com/ewwx1/trener-szachowy-web" target="_blank" rel="noreferrer">Kod źródłowy</a>.</p>
      </footer>
    </main>
  )
}

export const opisPartii = (p: Partia) =>
  `${p.kolorGracza === 'w' ? 'białe' : 'czarne'}, ${p.chessCom ? `chess.com, ${p.chessCom.przeciwnik} (${p.chessCom.ranking})` : p.znajomy ? 'ze znajomym' : `bot ${szacunekChessCom(p.eloBota)}`}${p.chessCom ? '' : p.zegar ? `, ${p.zegar.minuty} + ${p.zegar.dodatek}` : ', bez zegara'}${p.sprawdzian ? ', bez podpowiedzi' : ''}`

function Dzial({ ikona, nazwa, opis, ile = 0, wylaczony, idz }: { ikona: 'debiuty' | 'zadania' | 'bledy' | 'analiza' | 'nauka' | 'koncowki' | 'naslepo'; nazwa: string; opis: string; ile?: number; wylaczony?: boolean; idz: () => void }) {
  return (
    <button className="kafel" onClick={idz} disabled={wylaczony}>
      <Ikona nazwa={ikona} />
      <span><b>{nazwa}</b><small>{opis}</small></span>
      {ile > 0 && <span className="ile" aria-label={`do powtórki: ${ile}`}>{ile}</span>}
      <Ikona nazwa="dalej" />
    </button>
  )
}

const pole = (p: string, kolor: 'w' | 'b') => { const x = p.charCodeAt(0) - 97, y = 8 - Number(p[1]); return kolor === 'w' ? y * 8 + x : 63 - (y * 8 + x) }

interface PropsStolu {
  przerwana?: Partia; blad?: Blad; ile: number; ostatnia?: Partia; gotowe: boolean
  graj: (p: Partia) => void; analizuj: (p: Partia) => void; popraw: () => void
}

/** Plansza na stronie głównej pokazuje to, co jest do zrobienia: przerwaną partię, własny błąd albo ostatnią partię. */
function Stol({ przerwana, blad, ile, ostatnia, gotowe, graj, analizuj, popraw }: PropsStolu) {
  const koncowa = (p: Partia) => odtworz({ ruchy: p.ruchy.map((r) => r.uci) }).fen()
  if (przerwana) return (
    <section className="stol">
      <Tablica fen={koncowa(przerwana)} kolor={przerwana.kolorGracza} ostatni={przerwana.ruchy.at(-1)?.uci} />
      <div className="podpis">
        <p><b>Przerwana partia</b><small>{opisPartii(przerwana)}, ruch {Math.floor(przerwana.ruchy.length / 2) + 1}</small></p>
        <button className="glowny" disabled={!gotowe} onClick={() => graj(przerwana)} aria-label="Wznów przerwaną partię">Wznów</button>
      </div>
    </section>
  )
  if (blad) {
    const [, strona, , , , nr] = blad.fen.split(' ')
    return (
      <section className="stol">
        <Tablica fen={odtworz({ start: blad.fen, ruchy: [blad.uci] }).fen()} kolor={strona as 'w' | 'b'} ostatni={blad.uci} etykieta={blad.etykieta} />
        <div className="podpis">
          <p><b>{nr}.{strona === 'b' && '..'}{blad.san} do poprawienia</b><small>{NAZWY[blad.etykieta]} z partii {new Date(blad.data).toLocaleDateString('pl-PL', { day: 'numeric', month: 'long' })}{ile > 1 && `, czeka jeszcze ${ile - 1}`}</small></p>
          <button disabled={!gotowe} onClick={popraw}>Popraw</button>
        </div>
      </section>
    )
  }
  return (
    <section className="stol">
      <Tablica fen={ostatnia ? koncowa(ostatnia) : odtworz({ ruchy: [] }).fen()} kolor={ostatnia?.kolorGracza ?? 'w'} ostatni={ostatnia?.ruchy.at(-1)?.uci} />
      <div className="podpis">
        <p><b>{ostatnia ? 'Ostatnia partia' : 'Pierwsza partia'}</b><small>{ostatnia ? opisPartii(ostatnia) : 'Twoje błędy z partii wrócą tu do poprawienia'}</small></p>
        {ostatnia && <button disabled={!gotowe} onClick={() => (wynikPartii(ostatnia) ? analizuj(ostatnia) : graj(ostatnia))}>{wynikPartii(ostatnia) ? 'Analizuj' : 'Graj dalej'}</button>}
      </div>
    </section>
  )
}

/** Nieruchoma plansza z pozycją i ostatnim ruchem. */
export function Tablica({ fen, kolor, ostatni, etykieta }: { fen: string; kolor: 'w' | 'b'; ostatni?: string; etykieta?: Etykieta }) {
  const { opcje } = useOpcje()
  const pola = useMemo(() => { const p = odtworz({ start: fen, ruchy: [] }).board().flat(); return kolor === 'w' ? p : p.reverse() }, [fen, kolor])
  const zolte = ostatni ? [pole(ostatni.slice(0, 2), kolor), pole(ostatni.slice(2, 4), kolor)] : []
  return (
    <div className="miniatura" aria-hidden>
      {pola.map((f, i) => {
        const Figura = f && defaultPieces[f.color + f.type.toUpperCase()]
        const kolorPola = (i + (i >> 3)) % 2 ? PLANSZE[opcje.plansza].ciemne : PLANSZE[opcje.plansza].jasne
        return (
          <span key={i} style={{ background: zolte.includes(i) ? `linear-gradient(rgba(255,235,60,.5), rgba(255,235,60,.5)), ${kolorPola}` : kolorPola }}>
            {Figura && <Figura />}{etykieta && i === zolte[1] && <Znaczek etykieta={etykieta} />}
          </span>
        )
      })}
    </div>
  )
}
