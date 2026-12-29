// Analiza partii: podsumowanie jak po meczu, a potem przegląd ruch po ruchu, w którym można dowolnie grać.
import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { MIN_DECYZJI, SIATKA_ELO, szacujElo } from '../logika/elo'
import { nazwaDebiutu } from '../logika/ksiazka'
import { NAZWY, ZATRZYMUJACE, type Etykieta, type Wynik } from '../logika/ocena'
import { opisRuchu } from '../logika/opis'
import { ocenianaPoPartii, szacunekChessCom, wynikPartii, type Partia, type SzacunekElo } from '../logika/partia'
import { cofnieteBledy, decyzje } from '../logika/podsumowanie'
import {
  bilans, dalej, fazy, FAZY, kluczowe, liniaSan, napisWyniku, ocenBrakujace, ruchyDo, stronaRuchu, wstecz, wykres, zagraj, zdanieOPartii, znaneOceny,
  type Miejsce, type Oceny, type Strona,
} from '../logika/przeglad'
import { ocenRuch, odwroc, type Ocena } from '../logika/sedzia'
import { koniec, odtworz, wykonaj } from '../logika/szachy'
import type { Linia } from '../logika/uci'
import { dopiszOcene, uzupelnijPartie } from '../logika/zapis'
import { stockfish, type Sedzia } from '../silniki/przegladarka'
import { useKlawisze } from './klawiatura'
import { PasekPrzewagi } from './PasekPrzewagi'
import { Plansza, type Strzalka } from './Plansza'
import { useOpcje } from './Ustawienia'
import { Figura, Ikona } from './Ikona'
import { ELO_GRACZA, KOLORY, Naglowek, strzalka, type Silniki, TytulPanelu, Wyjasnienie, Zbite } from './wspolne'
import { Teoria } from './Teoria'
import { Wykres } from './Wykres'
import { Znaczek } from './Znaczek'

const WIERSZE: Etykieta[] = ['genialny', 'swietny', 'najlepszy', 'bardzoDobry', 'dobry', 'ksiazkowy', 'niedokladnosc', 'blad', 'przeoczenie', 'grubyBlad']
const POLA: Record<Etykieta, string> = {
  genialny: '27,172,166', swietny: '92,139,176', najlepszy: '129,182,76', bardzoDobry: '129,182,76', dobry: '150,175,139', ksiazkowy: '213,164,125',
  niedokladnosc: '247,198,49', blad: '255,164,89', grubyBlad: '250,65,45', przeoczenie: '255,119,105',
}

interface Silniki2 { linie: Sedzia; sedzia: Sedzia }
/** Ponowna próba w pozycji przed ruchem `i` partii. */
interface Proba { i: number; uci?: string; ocena?: Ocena; pokaz?: boolean }

export function Przeglad({ s, partia, onMenu, graj }: { s: Silniki; partia: Partia; onMenu: () => void; graj: (p: Partia) => void }) {
  const { otworz } = useOpcje()
  const glowna = useMemo(() => partia.ruchy.map((r) => r.uci), [partia])
  const sany = useMemo(() => partia.ruchy.map((r) => r.san), [partia])
  const ja = partia.kolorGracza
  const tablica = !glowna.length
  const stan = wynikPartii(partia)

  const [widok, setWidok] = useState<'bilans' | 'ruchy'>(tablica ? 'ruchy' : 'bilans')
  const [m, setM] = useState<Miejsce>({ od: 0, wariant: [], k: 0 })
  const [oceny, setOceny] = useState<Oceny>(() => znaneOceny(partia))
  const [teoria, setTeoria] = useState(partia.teoria)
  const [boczne, setBoczne] = useState<Record<string, Ocena>>({})
  const [linie, setLinie] = useState<{ klucz: string; linie: Linia[] } | null>(null)
  const [silnikWl, setSilnikWl] = useState(true)
  const [botWl, setBotWl] = useState(false)
  const [proba, setProba] = useState<Proba | null>(null)
  const [leci, setLeci] = useState(false)
  const [obrot, setObrot] = useState<Strona>(ja)
  const [blad, setBlad] = useState('')
  const [silniki, setSilniki] = useState<Silniki2 | null>(null)
  const pamiec = useRef(new Map<string, Linia[]>())
  const zyje = useRef(true)

  // osobne silniki: linie można przerywać, a oceny ruchów muszą się policzyć do końca
  useEffect(() => {
    zyje.current = true
    const x = { linie: stockfish(setBlad), sedzia: stockfish(setBlad) }
    setSilniki(x)
    return () => { zyje.current = false; x.linie.zamknij(); x.sedzia.zamknij() }
  }, [])

  // brakujące oceny (zwykle ruchy bota) liczą się w tle i zostają zapisane
  useEffect(() => {
    if (!silniki) return
    let aktualne = true
    const dopisane: Record<number, Ocena> = { ...partia.analiza }
    ocenBrakujace(silniki.sedzia, s.ksiazka, partia, (i, o) => {
      if (!aktualne) return false
      const mojBezOceny = ocenianaPoPartii(partia) && !!stan && stronaRuchu(i) === ja
      if (!mojBezOceny) dopisane[i] = o
      setOceny((x) => { const y = [...x]; y[i] = o; return y })
      // po partii bez podpowiedzi własne błędy idą do powtórek, tak jak w zwykłej partii
      if (mojBezOceny) dopiszOcene(localStorage, partia, i, o)
      else uzupelnijPartie(localStorage, partia.id, { analiza: { ...dopisane } })
      return true
    }).catch((e) => { if (aktualne) setBlad(String(e)) })
    return () => { aktualne = false }
  }, [silniki]) // eslint-disable-line react-hooks/exhaustive-deps

  const ruchy = proba ? [...glowna.slice(0, proba.i), ...(proba.uci ? [proba.uci] : [])] : ruchyDo(glowna, m)
  const klucz = ruchy.join(' ')
  const gra = useMemo(() => odtworz({ ruchy }), [klucz]) // eslint-disable-line react-hooks/exhaustive-deps
  const fen = gra.fen()
  const naKoncu = koniec(gra)
  const wWariancie = !proba && m.k > 0

  // trzy najlepsze linie dla bieżącej pozycji
  useEffect(() => {
    if (!silniki || !silnikWl || naKoncu || proba) return
    const gotowe = pamiec.current.get(klucz)
    if (gotowe) return setLinie({ klucz, linie: gotowe })
    let aktualne = true
    silniki.linie.przerwij()
    silniki.linie.analizuj({ ruchy }, { wezly: 800_000, warianty: 3, maxMs: 1900 }).then((l) => {
      if (!aktualne) return
      pamiec.current.set(klucz, l)
      setLinie({ klucz, linie: l })
    }, (e) => { if (aktualne) setBlad(String(e)) })
    return () => { aktualne = false }
  }, [klucz, silniki, silnikWl, !!proba]) // eslint-disable-line react-hooks/exhaustive-deps

  // ostatni ruch na planszy i jego ocena
  const nr = ruchy.length - 1
  const ocenaRuchu = proba ? proba.ocena : wWariancie ? boczne[klucz] : oceny[nr]
  const uciOstatni = ruchy.at(-1)
  const sanOstatni = useMemo(() => {
    if (!uciOstatni) return null
    const g = odtworz({ ruchy: ruchy.slice(0, -1) })
    const przed = g.fen()
    const san = wykonaj(g, uciOstatni).san
    return { san, przed, opis: opisRuchu(przed, san) }
  }, [klucz]) // eslint-disable-line react-hooks/exhaustive-deps
  const sanW = (pozycja: string, uci: string) => { try { return wykonaj(odtworz({ ruchy: pozycja ? pozycja.split(' ') : [] }), uci).san } catch { return null } }
  const zly = !!ocenaRuchu && ZATRZYMUJACE.includes(ocenaRuchu.etykieta)
  const lepszy = ocenaRuchu && ocenaRuchu.najlepszyRuch !== uciOstatni ? sanW(ruchy.slice(0, -1).join(' '), ocenaRuchu.najlepszyRuch) : null

  async function ocenBoczny(przed: string[], uci: string): Promise<Ocena> {
    const k = przed.join(' ')
    const poprzednia = przed.length >= 2 ? (boczne[przed.slice(0, -1).join(' ')] ?? oceny[przed.length - 2]) : undefined
    const o = await ocenRuch(silniki!.sedzia, s.ksiazka, { ruchy: przed }, uci, undefined, poprzednia?.eZagrany ?? null)
    if (zyje.current) setBoczne((x) => ({ ...x, [k ? `${k} ${uci}` : uci]: o }))
    return o
  }

  const miejsce = useRef(m)
  miejsce.current = m

  function rusz(uci: string) {
    if (!silniki) return
    setLeci(false)
    if (proba) {
      if (proba.uci) return
      const i = proba.i
      setProba({ i, uci })
      ocenRuch(silniki.sedzia, s.ksiazka, { ruchy: glowna.slice(0, i) }, uci, undefined, oceny[i - 2]?.eZagrany ?? null)
        .then((ocena) => { if (zyje.current) setProba((p) => (p && p.i === i && p.uci === uci ? { ...p, ocena } : p)) }, (e) => setBlad(String(e)))
      return
    }
    const przed = ruchyDo(glowna, m)
    const po = zagraj(glowna, m, uci)
    setM(po)
    setWidok('ruchy')
    if (!po.k) return // ruch z partii: ocena już jest albo się liczy
    ocenBoczny(przed, uci).catch((e) => setBlad(String(e)))
    if (!botWl || !s.botGotowy) return
    const teraz = [...przed, uci]
    const g = odtworz({ ruchy: teraz })
    if (koniec(g)) return
    void (async () => {
      const [odp] = await Promise.all([s.bot.ruch(g.fen(), partia.eloBota, ELO_GRACZA), s.bot.czekaj(500)])
      // gracz mógł w tym czasie cofnąć albo pójść inną drogą
      if (!zyje.current || ruchyDo(glowna, miejsce.current).join(' ') !== teraz.join(' ')) return
      setM(zagraj(glowna, miejsce.current, odp.uci))
      await ocenBoczny(teraz, odp.uci)
    })().catch((e) => setBlad(String(e)))
  }

  const idz = (x: Miejsce) => { setProba(null); setM(x); setWidok('ruchy') }
  const skocz = (od: number) => idz({ od: Math.max(0, Math.min(glowna.length, od)), wariant: [], k: 0 })
  const cofnij = () => { setLeci(false); idz(wstecz(proba ? { od: proba.i, wariant: [], k: 0 } : m)) }
  const naprzod = () => { setLeci(false); idz(dalej(glowna, m)) }
  const poczatek = () => { setLeci(false); skocz(0) }
  const koniecPartii = () => { setLeci(false); if (m.wariant.length) idz({ ...m, k: m.wariant.length }); else skocz(glowna.length) }
  const mozeDalej = !proba && (m.wariant.length ? m.k < m.wariant.length : m.od < glowna.length)
  const mozeWstecz = !!proba || m.od > 0 || m.k > 0

  // odtwarzanie partii jak filmu
  useEffect(() => {
    if (!leci) return
    if (!mozeDalej) return setLeci(false)
    const t = setTimeout(() => setM((x) => dalej(glowna, x)), 900)
    return () => clearTimeout(t)
  }, [leci, m]) // eslint-disable-line react-hooks/exhaustive-deps

  useKlawisze((e) => {
    const co = { ArrowLeft: cofnij, ArrowRight: naprzod, ArrowUp: poczatek, ArrowDown: koniecPartii }[e.key]
    co?.()
    return !!co
  })

  const aktualne = silnikWl && !proba && linie?.klucz === klucz ? linie.linie : []
  const zBialych = (l: Wynik) => (gra.turn() === 'w' ? l : odwroc(l))
  const wynikPaska: Wynik = naKoncu
    ? (naKoncu.powod === 'mat' ? (naKoncu.wynik === '1-0' ? { mate: 1 } : { mate: -1 }) : { cp: 0 })
    : aktualne[0] ? zBialych(aktualne[0]) : ocenaRuchu?.dlaBialych ?? (nr < 0 ? { cp: 20 } : oceny[Math.min(nr, m.od - 1)]?.dlaBialych ?? { cp: 20 })

  const strzalki: Strzalka[] = []
  if (proba?.pokaz && !proba.uci && oceny[proba.i]) strzalki.push(strzalka(oceny[proba.i]!.najlepszyRuch, KOLORY.najlepszy))
  else if (!proba && !wWariancie && teoria?.kto === 'gracz' && teoria.ruchy.length && m.od === teoria.nr) strzalki.push(strzalka(teoria.ruchy[0].uci, KOLORY.najlepszy))
  else if (zly && lepszy && !proba) strzalki.push(strzalka(ocenaRuchu!.najlepszyRuch, KOLORY.najlepszy))
  else if (aktualne[0]) strzalki.push(strzalka(aktualne[0].pv[0], '#5c8bb0'))

  const doZrobienia = glowna.filter((_, i) => !oceny[i]).length
  const zrobione = glowna.length - doZrobienia
  const listaKluczowych = useMemo(() => kluczowe(oceny, ja), [oceny, ja])
  const nastepny = listaKluczowych.find((i) => i + 1 > m.od)
  const debiut = nazwaDebiutu(s.ksiazka, { ruchy }) || (tablica ? 'Pozycja początkowa' : '')

  const nazwaStrony = (k: Strona) => (tablica ? (k === 'w' ? 'Białe' : 'Czarne') : k === ja ? 'Ty' : partia.chessCom ? partia.chessCom.przeciwnik : partia.znajomy ? 'Znajomy' : 'Bot Maia-3')
  const gracz = (k: Strona) => (
    <div className="gracz">
      <span className={`awatar ${k}`}><Figura kod={k + (tablica || k === ja ? 'P' : 'N')} /></span>
      <div><b>{nazwaStrony(k)}</b><Zbite fen={fen} strona={k} /></div>
    </div>
  )

  // co mówi trener: same fakty z oceny silnika i z planszy
  let dymek: React.ReactNode
  const zTeorii = teoria?.kto === 'gracz' && !wWariancie && m.od === teoria.nr ? teoria.ruchy[0] : undefined
  if (proba) {
    const o = proba.ocena
    dymek = !proba.uci ? <p><b>Znajdź lepszy ruch</b> zamiast {sany[proba.i]}.{proba.pokaz && oceny[proba.i] && <> Silnik gra <b>{sanW(glowna.slice(0, proba.i).join(' '), oceny[proba.i]!.najlepszyRuch)}</b>.</>}</p>
      : !o ? <p>Oceniam...</p>
        : <p className="ocena"><Znaczek etykieta={o.etykieta} /> <b>{sanOstatni?.san}</b>: {NAZWY[o.etykieta]}. {o.strata < 0.05 ? <span className="dobrze">To ten ruch.</span> : <span className="zle">Da się lepiej.</span>}</p>
  } else if (!sanOstatni) {
    dymek = <p>{tablica ? 'Rusz dowolną figurą. Ocenię każdy ruch i pokażę najlepsze odpowiedzi.' : 'Początek partii. Strzałką w prawo przejdziesz dalej, a figurami możesz grać własne warianty.'}</p>
  } else {
    dymek = (
      <>
        <p className="ocena">{ocenaRuchu && <Znaczek etykieta={ocenaRuchu.etykieta} />} <b>{sanOstatni.san}</b>{ocenaRuchu ? `: ${NAZWY[ocenaRuchu.etykieta]}` : ': oceniam...'}<em>{napisWyniku(wynikPaska)}</em></p>
        {zly ? <Wyjasnienie fen={sanOstatni.przed} uci={uciOstatni!} o={ocenaRuchu!} /> : <p>{sanOstatni.opis}</p>}
        {zTeorii && <p>Teraz w teorii gra się <b>{zTeorii.san}</b> (strzałka). Ty zagrałeś {sany[m.od]}.</p>}
        {lepszy && !zly && ocenaRuchu!.strata >= 0.02 && <p>Lepsze było <b>{lepszy}</b>.</p>}
      </>
    )
  }

  const pary = []
  for (let i = 0; i < glowna.length; i += 2) pary.push(i)
  const lista = useRef<HTMLOListElement>(null)
  useEffect(() => {
    const l = lista.current
    const w = l?.querySelector<HTMLElement>('.biezacy')
    if (l && w) l.scrollTop += w.getBoundingClientRect().top - l.getBoundingClientRect().top - l.clientHeight / 2
  }, [m.od, widok])

  const nrWariantu = (i: number) => { const p = m.od + i; return p % 2 === 0 ? `${p / 2 + 1}.` : i === 0 ? `${Math.floor(p / 2) + 1}...` : '' }
  const sanyWariantu = useMemo(() => {
    const g = odtworz({ ruchy: glowna.slice(0, m.od) })
    return m.wariant.map((u) => wykonaj(g, u).san)
  }, [m.od, m.wariant.join(' ')]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <Naglowek tytul={tablica ? 'Analiza' : 'Analiza partii'} onMenu={onMenu}><button onClick={otworz}>Ustawienia</button></Naglowek>
      <main className="przeglad" data-fen={fen} data-od={proba ? proba.i : m.od} data-wariant={proba ? '' : m.k} data-widok={proba ? 'proba' : widok} data-zostalo={doZrobienia}>
        <div className="srodek">
          {gracz(obrot === 'w' ? 'b' : 'w')}
          <div className="z-paskiem">
            <PasekPrzewagi wynik={wynikPaska} odwrocony={obrot === 'b'} />
            <Plansza fen={fen} orientacja={obrot === 'w' ? 'white' : 'black'} aktywna={!!silniki && !naKoncu && !(proba?.uci)}
              onRuch={rusz} ostatni={uciOstatni} strzalki={strzalki}
              znaczek={ocenaRuchu && uciOstatni ? { pole: uciOstatni.slice(2, 4), etykieta: ocenaRuchu.etykieta } : undefined}
              kolorOstatniego={ocenaRuchu ? `rgba(${POLA[ocenaRuchu.etykieta]},.55)` : undefined} />
          </div>
          {gracz(obrot)}
        </div>
        <aside>
          <TytulPanelu tytul={tablica ? 'Analiza' : 'Analiza partii'} />
          {!tablica && (
            <div className="segment" role="tablist">
              {(['bilans', 'ruchy'] as const).map((w) => <button key={w} role="tab" aria-checked={widok === w} aria-selected={widok === w} onClick={() => { setProba(null); setWidok(w) }}>{w === 'bilans' ? 'Podsumowanie' : 'Ruch po ruchu'}</button>)}
            </div>
          )}
          {blad && <p className="alarm">{blad}</p>}
          <div className="trener" aria-live="polite">
            <span className="twarz"><Figura kod="wN" /></span>
            <div className="dymek">{widok === 'bilans' && !proba ? <p>{doZrobienia ? `Analizuję partię: ${zrobione} z ${glowna.length} ruchów.` : zdanieOPartii(oceny, ja, stan?.wynik ?? null, cofnieteBledy(partia).length)}</p> : dymek}</div>
          </div>
          {doZrobienia > 0 && <div className="postep" role="progressbar" aria-label="Postęp analizy" aria-valuenow={zrobione} aria-valuemax={glowna.length}><span style={{ width: `${(100 * zrobione) / glowna.length}%` }} /></div>}

          <div className="tresc">
            {!tablica && <Wykres szanse={wykres(Array.from({ length: glowna.length }, (_, i) => oceny[i]))} etykiety={oceny.map((o) => o?.etykieta)} biezacy={proba ? proba.i : m.od} skocz={skocz} />}

            {widok === 'bilans' && !proba ? (
              <>
                <Teoria sf={silniki?.sedzia ?? null} ksiazka={s.ksiazka} partia={{ ...partia, teoria, ruchy: partia.ruchy.map((r, i) => (r.ocena || stronaRuchu(i) !== ja ? r : { ...r, ocena: oceny[i] })) }} pokaz={() => skocz(teoria!.nr)}
                  zapisz={(t) => { setTeoria(t); uzupelnijPartie(localStorage, partia.id, { teoria: t }) }} />
                <Bilans s={s} partia={partia} oceny={oceny} nazwa={nazwaStrony} debiut={nazwaDebiutu(s.ksiazka, { ruchy: glowna })} />
              </>
            ) : (
              <>
                {proba ? (
                  <div className="przyciski">
                    {proba.uci ? <button onClick={() => setProba({ i: proba.i })}>Jeszcze raz</button> : <button onClick={() => setProba({ ...proba, pokaz: true })}>Pokaż rozwiązanie</button>}
                    <button className="glowny" onClick={() => idz({ od: proba.i + 1, wariant: [], k: 0 })}>Wróć do partii</button>
                  </div>
                ) : (
                  <div className="przyciski">
                    {zly && !wWariancie && stronaRuchu(nr) === ja && <button onClick={() => setProba({ i: nr })}>Spróbuj jeszcze raz</button>}
                    {m.wariant.length > 0 && <button onClick={() => idz({ od: m.od, wariant: [], k: 0 })}>Wróć do partii</button>}
                    {!tablica && <button className="glowny" disabled={nastepny === undefined} onClick={() => skocz(nastepny! + 1)}>Następny ważny ruch</button>}
                  </div>
                )}

                {silnikWl && !proba && (
                  <ul className="linie" aria-label="Linie silnika">
                    {[0, 1, 2].map((i) => {
                      const l = aktualne[i]
                      return <li key={i}>{l ? <button onClick={() => rusz(l.pv[0])}><b>{napisWyniku(zBialych(l))}</b><span>{liniaSan(fen, l.pv)}</span></button> : <span className="uwaga">{i === 0 ? (naKoncu ? `Koniec: ${naKoncu.wynik}, ${naKoncu.powod}` : aktualne.length ? '' : 'Liczę...') : ''}</span>}</li>
                    })}
                  </ul>
                )}
                {debiut && <p className="debiut">{debiut}</p>}

                <ol className="ruchy" ref={lista}>
                  {pary.map((i) => (
                    <Fragment key={i}>
                      <li>
                        <i>{i / 2 + 1}.</i>
                        {[i, i + 1].map((j) => sany[j] ? <button key={j} className={m.od === j + 1 && !m.k ? 'biezacy' : ''} onClick={() => skocz(j + 1)}>{sany[j]} {oceny[j] && <Znaczek etykieta={oceny[j]!.etykieta} />}</button> : <span key={j} />)}
                      </li>
                      {m.wariant.length > 0 && (m.od === i + 1 || m.od === i + 2) && <Wariant {...{ m, sany: sanyWariantu, glowna, boczne, nrWariantu, idz }} />}
                    </Fragment>
                  ))}
                  {m.wariant.length > 0 && m.od === 0 && <Wariant {...{ m, sany: sanyWariantu, glowna, boczne, nrWariantu, idz }} />}
                </ol>

                <div className="lista-opcji">
                  <label className="wiersz"><span><b>Silnik</b><small>Trzy najlepsze linie i strzałka</small></span><input type="checkbox" role="switch" checked={silnikWl} onChange={(e) => setSilnikWl(e.target.checked)} /></label>
                  <label className="wiersz"><span><b>Bot odpowiada</b><small>Zagraj ruch, a Maia-3 odpowie jak w partii</small></span><input type="checkbox" role="switch" checked={botWl} onChange={(e) => setBotWl(e.target.checked)} /></label>
                </div>
                <div className="przyciski">
                  <button onClick={() => setObrot(obrot === 'w' ? 'b' : 'w')}>Obróć planszę</button>
                  <button disabled={!!naKoncu || !s.botGotowy} onClick={() => graj({ id: crypto.randomUUID(), data: new Date().toISOString(), kolorGracza: gra.turn(), eloBota: partia.eloBota, ruchy: ruchy.map((uci, i) => ({ uci, san: odtworz({ ruchy: ruchy.slice(0, i + 1) }).history().at(-1)! })) })}>Zagraj stąd z botem</button>
                </div>
              </>
            )}
          </div>

          {widok === 'bilans' && !proba && <button className="glowny duzy start" onClick={() => idz({ od: 0, wariant: [], k: 0 })}>Rozpocznij przegląd</button>}
          <nav className="nawigacja" aria-label="Przewijanie ruchów">
            <button aria-label="Na początek" disabled={!mozeWstecz} onClick={poczatek}><Ikona nazwa="poczatek" /></button>
            <button aria-label="Poprzedni ruch" disabled={!mozeWstecz} onClick={cofnij}><Ikona nazwa="wstecz" /></button>
            <button aria-label={leci ? 'Zatrzymaj' : 'Odtwarzaj'} disabled={!mozeDalej} onClick={() => { setWidok('ruchy'); setLeci(!leci) }}><Ikona nazwa={leci ? 'pauza' : 'odtworz'} /></button>
            <button aria-label="Następny ruch" disabled={!mozeDalej} onClick={naprzod}><Ikona nazwa="dalej" /></button>
            <button aria-label="Na koniec" disabled={!mozeDalej} onClick={koniecPartii}><Ikona nazwa="koniec" /></button>
          </nav>
        </aside>
      </main>
    </>
  )
}

interface PropsWariantu {
  m: Miejsce; sany: string[]; glowna: string[]; boczne: Record<string, Ocena>
  nrWariantu: (i: number) => string; idz: (m: Miejsce) => void
}

function Wariant({ m, sany, glowna, boczne, nrWariantu, idz }: PropsWariantu) {
  return (
    <li className="wariant" aria-label="Twój wariant">
      {sany.map((san, i) => {
        const o = boczne[[...glowna.slice(0, m.od), ...m.wariant.slice(0, i + 1)].join(' ')]
        return <button key={i} className={m.k === i + 1 ? 'biezacy' : ''} onClick={() => idz({ ...m, k: i + 1 })}>{nrWariantu(i)}{san} {o && <Znaczek etykieta={o.etykieta} />}</button>
      })}
    </li>
  )
}

/** Tabela jak po meczu: dokładność, liczba ruchów każdej klasy, Elo i fazy partii dla obu stron. */
function Bilans({ s, partia, oceny, nazwa, debiut }: { s: Silniki; partia: Partia; oceny: Oceny; nazwa: (k: Strona) => string; debiut: string }) {
  const f = useMemo(() => fazy(partia.ruchy.map((r) => r.uci)), [partia])
  const cofniete = useMemo(() => cofnieteBledy(partia), [partia])
  const moje = (k: Strona) => bilans(oceny, f, k, k === partia.kolorGracza ? cofniete : [])
  const b = { w: moje('w'), b: moje('b') }
  const [elo, setElo] = useState<Partial<Record<Strona, SzacunekElo | null>>>({})

  useEffect(() => {
    if (!s.botGotowy) return
    let aktualne = true
    void (async () => {
      for (const k of ['w', 'b'] as const) {
        const d = decyzje({ ...partia, kolorGracza: k, cofniete: k === partia.kolorGracza ? partia.cofniete : [] })
        const log: number[][] = []
        if (d.length >= MIN_DECYZJI) for (const { fen, uci } of d) {
          log.push(await s.bot.logSzanse(fen, uci, SIATKA_ELO))
          if (!aktualne) return
        }
        setElo((x) => ({ ...x, [k]: szacujElo(log) }))
      }
    })().catch(() => {})
    return () => { aktualne = false }
  }, [s.botGotowy]) // eslint-disable-line react-hooks/exhaustive-deps

  const liczba = (x: number | null | undefined) => (x === null || x === undefined ? '–' : x.toFixed(1).replace('.', ','))
  const napisElo = (k: Strona) => (elo[k] === undefined ? '...' : elo[k] ? szacunekChessCom(elo[k]!.elo) : '–')
  return (
    <table className="bilans" data-elo={elo.w !== undefined && elo.b !== undefined ? 'gotowe' : ''}>
      <thead><tr><th scope="col"><span className="ukryte">Kategoria</span></th><th scope="col">{nazwa('w')}<small>białe</small></th><th /><th scope="col">{nazwa('b')}<small>czarne</small></th></tr></thead>
      <tbody>
        <tr className="duze"><th scope="row">Dokładność{cofniete.length > 0 && <small>z cofniętymi błędami</small>}</th><td><b>{liczba(b.w.dokladnosc)}</b></td><td /><td><b>{liczba(b.b.dokladnosc)}</b></td></tr>
        <tr className="duze"><th scope="row">Elo za partię<small>szacunek, chess.com</small></th><td><b>{napisElo('w')}</b></td><td /><td><b>{napisElo('b')}</b></td></tr>
        {WIERSZE.map((e) => (
          <tr key={e} data-etykieta={e}><th scope="row">{NAZWY[e]}</th><td className={`t-${e}`}>{b.w.liczby[e] ?? 0}</td><td><Znaczek etykieta={e} /></td><td className={`t-${e}`}>{b.b.liczby[e] ?? 0}</td></tr>
        ))}
        {FAZY.filter(([k]) => b.w.fazy[k] !== undefined || b.b.fazy[k] !== undefined).map(([k, n]) => (
          <tr key={k}><th scope="row">{n}</th><td>{liczba(b.w.fazy[k])}</td><td /><td>{liczba(b.b.fazy[k])}</td></tr>
        ))}
        {debiut && <tr><th scope="row">Debiut</th><td colSpan={3}>{debiut}</td></tr>}
      </tbody>
    </table>
  )
}
