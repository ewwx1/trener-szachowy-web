// Krok „Końcówka”: krótka lekcja, potem gra od zadanej pozycji. Ruchy bota: Maia-3, oceny: Stockfish.
import { useEffect, useState } from 'react'
import { CELE, dopiszKoncowke, KONCOWKI, rozstrzygnij, wybierzKoncowke, type Koncowka as Pozycja } from '../logika/koncowki'
import { naCp, NAZWY, PAUZUJACE } from '../logika/ocena'
import { wczytajNauke, zapiszNauke } from '../logika/plan'
import { ocenRuch, type Ocena } from '../logika/sedzia'
import { koniec, odtworz, wykonaj } from '../logika/szachy'
import { wybranaSila } from './Menu'
import { Plansza } from './Plansza'
import { ELO_GRACZA, Naglowek, TytulPanelu, useAnaliza, type Silniki } from './wspolne'
import { Znaczek } from './Znaczek'

interface Props { s: Silniki; wroc: () => void; onMenu: () => void; naKoniec: () => void }

export function Koncowka({ s, wroc, onMenu, naKoniec }: Props) {
  const [k, setK] = useState<Pozycja>(() => wybierzKoncowke(wczytajNauke(localStorage).koncowki))
  const [proba, setProba] = useState(0)
  return (
    <Proba key={`${k.id}-${proba}`} k={k} s={s} wroc={wroc} onMenu={onMenu} naKoniec={naKoniec}
      jeszczeRaz={() => setProba(proba + 1)} inna={() => setK(KONCOWKI[(KONCOWKI.indexOf(k) + 1) % KONCOWKI.length])} />
  )
}

function Proba({ k, s, wroc, onMenu, naKoniec, jeszczeRaz, inna }: Props & { k: Pozycja; jeszczeRaz: () => void; inna: () => void }) {
  const moj = k.fen.split(' ')[1] as 'w' | 'b'
  const [ruchy, setRuchy] = useState<string[]>([])
  const [ocena, setOcena] = useState<{ o: Ocena; san: string } | null>(null)
  const [ocenia, setOcenia] = useState(false)
  const [czeka, setCzeka] = useState(false) // po błędzie bot stoi
  const [wynik, setWynik] = useState<{ udana: boolean; powod: string } | null>(null)
  const [startCp, setStartCp] = useState<number | null>(null)
  const [awaria, setAwaria] = useState('')
  const analizuj = useAnaliza(s.sf)
  const gra = odtworz({ start: k.fen, ruchy })
  const ruchGracza = !wynik && !ocenia && !czeka && startCp !== null && gra.turn() === moj
  const ruchBota = !wynik && !ocenia && !czeka && s.botGotowy && gra.turn() !== moj

  useEffect(() => {
    let aktualne = true
    analizuj({ start: k.fen, ruchy: [] }).then(([l]) => { if (aktualne) setStartCp(naCp(l)) }, (e) => setAwaria(String(e)))
    return () => { aktualne = false }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  function zakoncz(w: { udana: boolean; powod: string }) {
    setWynik(w)
    const stan = wczytajNauke(localStorage)
    try { zapiszNauke(localStorage, { ...stan, koncowki: dopiszKoncowke(stan.koncowki, k.id, w.udana) }) } catch { /* pełna pamięć: ćwiczenie idzie dalej */ }
    naKoniec()
  }

  useEffect(() => {
    if (!ruchBota) return
    let aktualne = true
    void (async () => {
      const [{ uci }] = await Promise.all([s.bot.ruch(gra.fen(), wybranaSila(), ELO_GRACZA), s.bot.czekaj(500)])
      if (!aktualne) return
      const po = [...ruchy, uci]
      setRuchy(po)
      // po ruchu bota partia może się skończyć (mat, pat, powtórzenie, goły król)
      const g = odtworz({ start: k.fen, ruchy: po })
      if (koniec(g)) zakoncz(rozstrzygnij(k, g, moj, Math.ceil(po.length / 2), 0, false, startCp ?? 0)!)
    })().catch((e) => { if (aktualne) setAwaria(String(e)) })
    return () => { aktualne = false }
  }, [ruchBota, ruchy.length]) // eslint-disable-line react-hooks/exhaustive-deps

  async function rusz(uci: string) {
    if (!ruchGracza) return
    const przed = { start: k.fen, ruchy }
    const san = wykonaj(odtworz(przed), uci).san
    setOcenia(true)
    setOcena(null)
    setRuchy([...ruchy, uci])
    try {
      const o = await ocenRuch(s.sf, s.ksiazka, przed, uci, analizuj(przed))
      setOcena({ o, san })
      const po = odtworz({ start: k.fen, ruchy: [...ruchy, uci] })
      const cp = naCp(o.dlaBialych) * (moj === 'w' ? 1 : -1)
      const moich = ruchy.filter((_, i) => i % 2 === 0).length + 1
      // po błędzie najpierw można się cofnąć; wynik liczymy dopiero, gdy partia się skończy albo grasz dalej
      if (PAUZUJACE.includes(o.etykieta) && !koniec(po)) setCzeka(true)
      else {
        const w = rozstrzygnij(k, po, moj, moich, cp, uci.length === 5, startCp!)
        if (w) zakoncz(w)
      }
    } catch (e) {
      setAwaria(String(e))
    }
    setOcenia(false)
  }

  function cofnij() {
    setRuchy(ruchy.slice(0, -1))
    setOcena(null)
    setCzeka(false)
  }

  return (
    <>
      <Naglowek tytul="Końcówka" onMenu={onMenu}><button onClick={wroc}>Wróć do planu</button></Naglowek>
      <main className="nauka" data-fen={gra.fen()} data-koncowka={k.id} data-ruch-gracza={ruchGracza} data-wynik={wynik ? (wynik.udana ? 'udana' : 'nieudana') : ''}>
        <div className="srodek">
          <Plansza fen={gra.fen()} orientacja={moj === 'w' ? 'white' : 'black'} aktywna={ruchGracza} onRuch={rusz} ostatni={ruchy.at(-1)} strzalki={[]}
            znaczek={ocena && ruchy.length && (czeka || gra.turn() !== moj) ? { pole: ruchy.at(-1)!.slice(2, 4), etykieta: ocena.o.etykieta } : undefined}
            reakcja={wynik ? { typ: wynik.udana ? 'dobrze' : 'zle', nr: k.id } : undefined} />
        </div>
        <aside>
          <TytulPanelu tytul={k.nazwa}><button onClick={wroc}>Wróć do planu</button></TytulPanelu>
          {awaria && <p className="alarm">{awaria}</p>}
          <p><b>Grasz {moj === 'w' ? 'białymi' : 'czarnymi'}. {CELE[k.cel]}</b></p>
          <div className="rutyna"><b>Zanim ruszysz</b><ol>{k.zasady.map((z) => <li key={z}>{z}</li>)}</ol></div>
          <div className="werdykt" aria-live="polite">
            {ocenia ? <p>Oceniam...</p> : ocena ? <p className="ocena"><Znaczek etykieta={ocena.o.etykieta} /> <b>{ocena.san}</b>: {NAZWY[ocena.o.etykieta]}</p> : null}
            {wynik ? <p className={wynik.udana ? 'dobrze' : 'zle'}>{wynik.powod}</p>
              : !ocenia && !czeka && <p>{!s.botGotowy ? 'Ładuję bota...' : ruchGracza ? 'Twój ruch.' : startCp === null ? 'Sprawdzam pozycję...' : 'Bot myśli...'}</p>}
            <div className="przyciski">
              {czeka && <button className="glowny" onClick={cofnij}>Cofnij i szukaj</button>}
              {czeka && <button onClick={() => setCzeka(false)}>Graj dalej</button>}
              {wynik && <button className="glowny" onClick={wroc}>Dalej w planie</button>}
              {wynik && <button onClick={jeszczeRaz}>Jeszcze raz</button>}
              {!czeka && !wynik && !!ruchy.length && <button disabled={ocenia} onClick={jeszczeRaz}>Od początku</button>}
              {(wynik || !ruchy.length) && <button onClick={inna}>Inna końcówka</button>}
            </div>
          </div>
        </aside>
      </main>
    </>
  )
}
