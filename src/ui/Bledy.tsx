import { useEffect, useRef, useState } from 'react'
import { NAZWY, ZATRZYMUJACE } from '../logika/ocena'
import { zaliczDzien } from '../logika/postep'
import { kiedy, zapiszWynik } from '../logika/powtorki'
import { ciagDalszy, koniecPuzzla, przewaga, RUCHY_PUZZLA, zaliczony } from '../logika/puzzle'
import { ocenRuch, type Ocena } from '../logika/sedzia'
import { koniec as stanPartii, odtworz, wykonaj } from '../logika/szachy'
import { motywBledu } from '../logika/wyjasnienie'
import { MOTYWY } from '../logika/zadania'
import { brakLinii, doCwiczen, kolejka, usunBlad, uzupelnijLinie, type Blad } from '../logika/zapis'
import { usePodglad } from './klawiatura'
import { Plansza } from './Plansza'
import { Podglad, KOLORY, Naglowek, strzalka, TytulPanelu, useAnaliza, Wyjasnienie, type Silniki } from './wspolne'
import { Znaczek } from './Znaczek'

export function Bledy({ s, onMenu, cwicz }: { s: Silniki; onMenu: () => void; cwicz: (motyw: string) => void }) {
  const [stan, setStan] = useState(() => ({ lista: doCwiczen(localStorage), nr: 0 }))
  const blad = stan.lista[0]
  const dalej = () => setStan(({ lista, nr }) => ({ lista: lista.length > 1 ? lista.slice(1) : doCwiczen(localStorage), nr: nr + 1 }))
  return (
    <>
      <Naglowek tytul="Moje błędy" onMenu={onMenu} />
      {blad ? <Poprawka key={stan.nr} s={s} zapisany={blad} dalej={dalej} cwicz={cwicz} /> : (
        <main className="lista">
          <section className="karta">
            <h2>Nie ma jeszcze błędów</h2>
            <p>Zagraj partię: każda niedokładność i każdy błąd trafią tutaj jako mini puzzle.</p>
          </section>
        </main>
      )}
    </>
  )
}

/** naWynik: w planie nauki przejść dalej można dopiero po próbie, więc „Pomiń” znika do tego czasu. */
export function Poprawka({ s, zapisany, dalej: nastepny, cwicz, naWynik, tytul = 'Moje błędy' }: {
  s: Silniki; zapisany: Blad; dalej: () => void; cwicz?: (motyw: string) => void; naWynik?: () => void; tytul?: string
}) {
  const [blad, setBlad] = useState(zapisany)
  /** dalej kilka ruchów jest prawie równie dobrych, więc nie ma czego szukać */
  const [spokojnie, setSpokojnie] = useState(false)
  /** ruchy, które zaraz padną same: odpowiedź rywala i spokojne ruchy obu stron */
  const [same, setSame] = useState<string[]>([])
  const [zagrane, setZagrane] = useState(0)
  const [pominiete, setPominiete] = useState(false)
  /** przyjęte ruchy obu stron od pozycji sprzed błędu */
  const [linia, setLinia] = useState<string[]>([])
  const [proba, setProba] = useState<{ uci: string; ocena?: Ocena } | null>(null)
  /** ocena ostatniego przyjętego ruchu gracza */
  const [ostatnia, setOstatnia] = useState<{ san: string; ocena: Ocena } | null>(null)
  const [silnik, setSilnik] = useState<{ krok: number; uci: string } | null>(null)
  const [rozwiazanie, setRozwiazanie] = useState(false)
  const [podpowiedz, setPodpowiedz] = useState(false)
  const [powtorka, setPowtorka] = useState<string | null>(null)
  const [awaria, setAwaria] = useState('')
  /** „Dlaczego?”: ile ruchów kary widać na planszy po słabym ruchu; null = zamknięte */
  const [dowod, setDowod] = useState<number | null>(null)
  const zyje = useRef(true)
  const byla = useRef(false)
  const dalej = () => { if (!naWynik || byla.current) nastepny() }
  useEffect(() => { zyje.current = true; return () => { zyje.current = false } }, [])
  const analizuj = useAnaliza(s.sf)

  const pozycja = { start: blad.fen, ruchy: linia }
  const gra = odtworz(pozycja)
  const kolor = odtworz({ start: blad.fen, ruchy: [] }).turn()
  const mojaKolej = linia.length % 2 === 0 && !same.length
  const koniec = spokojnie || koniecPuzzla(zagrane, !!stanPartii(gra))
  const naStarcie = !linia.length
  const zTeorii = (uci: string) => (naStarcie ? blad.teoria?.ruchy.find((r) => r.uci === uci) : undefined)
  const cel = koniec || !mojaKolej ? null : naStarcie ? blad.teoria?.ruchy[0].uci ?? blad.najlepszyRuch : silnik?.krok === linia.length ? silnik.uci : null
  const numer = Math.min(RUCHY_PUZZLA, zagrane + (mojaKolej ? 1 : 0))
  const czeka = !!proba && !proba.ocena
  const gotoweCel = !koniec && !proba && !rozwiazanie ? cel : null

  const dopisz = (uci: string) => { setPodpowiedz(false); setDowod(null); setLinia((l) => [...l, uci]) }

  // ruchy rywala (najlepsza obrona), liczenie kolejnej pozycji i odgrywanie rozwiązania
  useEffect(() => {
    if (koniec) return
    let aktualny = true
    let czasomierz: ReturnType<typeof setTimeout>
    const zagraj = (uci: string) => { czasomierz = setTimeout(() => { setZagrane((z) => z + 1); dopisz(uci) }, 800) }
    if (same.length) {
      czasomierz = setTimeout(() => { setSame(same.slice(1)); dopisz(same[0]) }, 700)
      return () => clearTimeout(czasomierz)
    }
    const odpowiedz = async () => {
      const uci = (!rozwiazanie && ostatnia?.ocena.kara) || (await analizuj(pozycja))[0].pv[0]
      const dalsze = await ciagDalszy(blad.fen, linia, uci, (p) => s.sf.analizuj(p, { wezly: 300_000, warianty: 3, maxMs: 700 }))
      if (!aktualny) return
      if (!dalsze) return setSpokojnie(true)
      setPominiete(dalsze.length > 1)
      setSame(dalsze)
    }
    const moj = async () => {
      if (rozwiazanie && naStarcie && cel) return zagraj(cel)
      const [l] = await analizuj(pozycja)
      if (!aktualny) return
      setSilnik({ krok: linia.length, uci: l.pv[0] })
      if (rozwiazanie) zagraj(l.pv[0])
      else if (naStarcie && brakLinii(blad)) { const b = await uzupelnijLinie(s.sf, localStorage, blad); if (zyje.current) setBlad(b) }
    }
    ;(mojaKolej ? moj() : odpowiedz()).catch((e) => { if (aktualny) setAwaria(String(e)) })
    return () => { aktualny = false; clearTimeout(czasomierz) }
  }, [linia.length, rozwiazanie, same.length]) // eslint-disable-line react-hooks/exhaustive-deps

  /** O terminie powtórki decyduje pierwsze potknięcie albo bezbłędne przejście. */
  function rozlicz(ok: boolean) {
    if (powtorka) return
    byla.current = true
    naWynik?.()
    setPowtorka(kiedy(zapiszWynik(localStorage, blad.id, ok)))
    zaliczDzien(localStorage)
  }
  useEffect(() => { if (koniec && !rozwiazanie) rozlicz(true) }, [koniec]) // eslint-disable-line react-hooks/exhaustive-deps

  async function rusz(uci: string) {
    setProba({ uci })
    try {
      const ocena = await ocenRuch(s.sf, s.ksiazka, pozycja, uci, analizuj(pozycja))
      if (!zyje.current) return
      const teoria = naStarcie && !!blad.teoria
      if (teoria ? !!zTeorii(uci) : zaliczony(ocena)) {
        setOstatnia({ san: wykonaj(odtworz(pozycja), uci).san, ocena })
        setProba(null)
        setZagrane((z) => z + 1)
        dopisz(uci)
      } else {
        setProba({ uci, ocena })
        // dobry ruch spoza teorii nie jest pomyłką: można szukać dalej
        if (!teoria || !zaliczony(ocena)) rozlicz(false)
      }
    } catch (e) {
      setAwaria(String(e))
    }
  }

  const motyw = koniec && !blad.teoria && ZATRZYMUJACE.includes(blad.etykieta) ? motywBledu(blad) : null
  const fen = proba ? odtworz({ start: blad.fen, ruchy: [...linia, proba.uci] }).fen() : gra.fen()
  const ostatniRuch = proba?.uci ?? linia.at(-1)
  const wszystkie = proba ? [...linia, proba.uci] : linia
  // przejście strzałką niczego nie zalicza: nierozwiązany błąd zostaje w kolejce
  const [ogladany, wroc] = usePodglad(wszystkie.length, wszystkie.join(' '), dalej)
  const oceniony = proba?.ocena ?? (!mojaKolej || koniec ? ostatnia?.ocena : undefined)
  // po mojej stronie linia ma nieparzystą długość: znaczek stoi przy moim ruchu
  const znaczek = oceniony && ostatniRuch && (proba || (linia.length % 2 === 1 && !same.length)) ? { pole: ostatniRuch.slice(2, 4), etykieta: oceniony.etykieta } : undefined
  // „Dlaczego?” tłumaczy nieudaną próbę, a bez niej ruch z partii; lepszego ruchu nie zdradza przed końcem
  const slaby = proba
    ? (proba.ocena && !zaliczony(proba.ocena) ? { przed: pozycja, fen: gra.fen(), uci: proba.uci, o: proba.ocena } : null)
    : blad.teoria || !ZATRZYMUJACE.includes(blad.etykieta) ? null : { przed: { start: blad.fen, ruchy: [] }, fen: blad.fen, uci: blad.uci, o: blad }
  const kary = slaby ? (slaby.o.liniaKary?.length ? slaby.o.liniaKary : slaby.o.kara ? [slaby.o.kara] : []).slice(0, 6) : []
  const widac = slaby && dowod !== null ? Math.min(dowod, kary.length) : null
  const ruchyDowodu = widac === null ? [] : [...slaby!.przed.ruchy, slaby!.uci, ...kary.slice(0, widac)]
  const sanKary = () => {
    const g = odtworz({ start: blad.fen, ruchy: [...slaby!.przed.ruchy, slaby!.uci] })
    return kary.slice(0, widac!).map((u) => wykonaj(g, u).san).join(' ')
  }
  const sanStartu = (uci: string) => wykonaj(odtworz({ start: blad.fen, ruchy: [] }), uci).san
  const sanLinii = () => {
    const g = odtworz({ start: blad.fen, ruchy: [] })
    return linia.map((u) => wykonaj(g, u).san).join(' ')
  }

  return (
    <main className="nauka" data-fen={fen} data-blad={blad.uci} data-krok={linia.length} data-najlepszy={gotoweCel ?? ''} data-koniec={koniec ? '1' : ''}>
      <div className="srodek">
        {widac !== null ? (
          <Plansza key="dowod" fen={odtworz({ start: blad.fen, ruchy: ruchyDowodu }).fen()} orientacja={kolor === 'w' ? 'white' : 'black'} aktywna={false} onRuch={() => {}}
            ostatni={ruchyDowodu.at(-1)} strzalki={kary[widac] ? [strzalka(kary[widac], widac % 2 ? KOLORY.najlepszy : KOLORY.zle)] : []} />
        ) : (
          <Plansza fen={ogladany === null ? fen : odtworz({ start: blad.fen, ruchy: wszystkie.slice(0, ogladany) }).fen()} orientacja={kolor === 'w' ? 'white' : 'black'}
            aktywna={ogladany === null && mojaKolej && !proba && !rozwiazanie && !koniec} onRuch={rusz}
            ostatni={ogladany === null ? ostatniRuch : wszystkie[ogladany - 1]} znaczek={ogladany === null ? znaczek : undefined}
            reakcja={proba?.ocena && !zaliczony(proba.ocena) ? { typ: 'zle', nr: wszystkie.join(' ') } : koniec && !rozwiazanie ? { typ: 'dobrze', nr: blad.id } : undefined}
            strzalki={ogladany === null && rozwiazanie && naStarcie ? [strzalka(blad.uci, KOLORY.zle)] : []}
            wskazane={ogladany === null && podpowiedz && gotoweCel ? [gotoweCel.slice(0, 2)] : undefined} />
        )}
      </div>
      <aside>
        <TytulPanelu tytul={tytul} />
        <p className="uwaga">{blad.teoria ? 'Teoria debiutu, partia' : 'Błąd'} z {new Date(blad.data).toLocaleDateString('pl-PL')}. Do poprawienia teraz: {kolejka(localStorage).length}.</p>
        {awaria && <p className="alarm">{awaria}</p>}
        <div className="werdykt" aria-live="polite">
          {ogladany !== null && <Podglad wroc={wroc} />}
          <p><Znaczek etykieta={blad.etykieta} /> W partii zagrałeś <b>{sanStartu(blad.uci)}</b> ({NAZWY[blad.etykieta].toLowerCase()}).</p>
          {blad.teoria && <p className="uwaga">{blad.teoria.debiut}</p>}
          {!koniec && <p><b>Ruch {numer} z {RUCHY_PUZZLA}. Grasz {kolor === 'w' ? 'białymi' : 'czarnymi'}.</b> {rozwiazanie ? 'Oglądasz rozwiązanie.' : naStarcie && blad.teoria ? 'Znajdź ruch z teorii.' : naStarcie ? 'Znajdź lepszy ruch.' : !mojaKolej ? 'Szukam następnego ważnego miejsca...' : 'Znajdź najlepszy ruch.'}</p>}
          {pominiete && mojaKolej && !koniec && !rozwiazanie && !proba && <p className="uwaga">Spokojne ruchy zagrałem za obie strony.</p>}
          {ostatnia && !proba && !rozwiazanie && <p className="dobrze"><b>{ostatnia.san}</b>: {NAZWY[ostatnia.ocena.etykieta]}.</p>}
          {czeka && <p>Oceniam...</p>}
          {proba?.ocena && <p className="zle"><b>{wykonaj(odtworz(pozycja), proba.uci).san}</b>: {NAZWY[proba.ocena.etykieta]}. {naStarcie && blad.teoria && zaliczony(proba.ocena) ? 'Dobry ruch, ale teoria gra tu inaczej.' : 'Jest lepszy ruch.'}</p>}
          {linia.length > 0 && blad.teoria && <p>{blad.teoria.ruchy.find((r) => r.uci === linia[0])?.dlaczego ?? blad.teoria.ruchy[0].dlaczego}</p>}
          {linia.length > 0 && <p className="uwaga">Wariant: {sanLinii()}</p>}
          {koniec && !blad.teoria && ZATRZYMUJACE.includes(blad.etykieta) && <Wyjasnienie fen={blad.fen} uci={blad.uci} o={blad} />}
          {slaby && dowod !== null && (
            <div className="dowod">
              {!koniec && <Wyjasnienie fen={slaby.fen} uci={slaby.uci} o={slaby.o} samSkutek />}
              {kary.length > 0 && (
                <>
                  <p className="uwaga">{widac ? `Tak to się toczy: ${sanKary()}` : 'Na planszy pozycja po słabym ruchu. Strzałka to odpowiedź rywala.'}</p>
                  <div className="przyciski">
                    <button disabled={!widac} onClick={() => setDowod(widac! - 1)}>Wstecz</button>
                    <button disabled={widac! >= kary.length} onClick={() => setDowod(widac! + 1)}>Następny ruch</button>
                  </div>
                </>
              )}
            </div>
          )}
          {koniec && <p><b>Koniec puzzla.</b>{spokojnie && ' Dalej kilka ruchów jest prawie równie dobrych.'} {stanPartii(gra)?.powod === 'mat' ? 'Mat.' : ostatnia && !rozwiazanie ? `Ocena dla Ciebie: ${przewaga(ostatnia.ocena.dlaBialych, kolor)}.` : ''}</p>}
          {powtorka && koniec && <p className="uwaga">Wróci {powtorka}.</p>}
          <div className="przyciski">
            {proba?.ocena && <button className="glowny" onClick={() => { setDowod(null); setProba(null) }}>Spróbuj jeszcze raz</button>}
            {slaby && <button aria-expanded={dowod !== null} onClick={() => setDowod(dowod === null ? 0 : null)}>{dowod === null ? 'Dlaczego?' : 'Ukryj wyjaśnienie'}</button>}
            {!koniec && !proba && !rozwiazanie && <button disabled={!cel} onClick={() => { rozlicz(false); setPodpowiedz(true) }}>Podpowiedź</button>}
            {!koniec && !rozwiazanie && <button disabled={czeka} onClick={() => { rozlicz(false); setProba(null); setDowod(null); setRozwiazanie(true) }}>Pokaż rozwiązanie</button>}
            {/* dobry początek bez dokończenia też się liczy */}
            {motyw && cwicz && <button onClick={() => cwicz(motyw)}>Zadania: {MOTYWY[motyw]}</button>}
            {(!naWynik || powtorka) && <button className={koniec ? 'glowny' : ''} onClick={() => { if (linia.length && !rozwiazanie) rozlicz(true); dalej() }}>{koniec || naWynik ? 'Następny błąd' : 'Pomiń'}</button>}
            {blad.teoria && <button onClick={() => { usunBlad(localStorage, blad.id); nastepny() }}>Usuń z powtórek</button>}
          </div>
        </div>
      </aside>
    </main>
  )
}
