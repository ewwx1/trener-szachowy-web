// Partia chess_v2 ze znajomym. Łącze, zegar, remis i rewanż jak w zwykłej grze; bez silnika i ocen.
import { useEffect, useMemo, useState } from 'react'
import { Chessboard } from 'react-chessboard'
import { cele, czyPromocja, losuj, nazwaPola, numer, odtworz2, POSTACIE, PROMOCJE, widziane, wSzachu, type Figura as Figura2, type Postac, type Ujawnienie } from '../logika/chess2'
import { PLANSZE } from '../logika/opcje'
import { dodajRuch, tyknij, wynikPartii, ziarno, type Partia } from '../logika/partia'
import { usunPartie, zapiszPartie } from '../logika/zapis'
import { BONUS_MS, kolorRywala, propozycjaRywala, rewanz as rewanzZnajomych } from '../logika/znajomi'
import { napisCzasu, uplyw } from '../logika/zegar'
import { Czat } from './Czat'
import { graj as dzwiek } from './dzwieki'
import { FIGURY_V2 } from './figuryV2'
import { Ikona } from './Ikona'
import { celStrzalki, useKlawisze } from './klawiatura'
import { useOpcje, useRuchome } from './Ustawienia'
import { useZnajomy } from './useZnajomy'
import { Naglowek, TytulPanelu } from './wspolne'

interface Props { poczatek: Partia; onMenu: () => void; onRewanz: (p: Partia) => void }

function Obrazek({ kod }: { kod: string }) {
  const F = FIGURY_V2[kod]
  return <span className="figura" aria-hidden><F /></span>
}

const kodFigury = (f: Figura2) => f.k + f.t.toUpperCase()

const NAZWY_FIGUR: Record<string, string> = { q: 'Hetman', r: 'Wieża', b: 'Goniec', n: 'Skoczek' }
const nazwaFigury = (t: string) => NAZWY_FIGUR[t] ?? POSTACIE[t as Postac].nazwa
const UDAWAL = { n: 'skoczka', b: 'gońca', p: 'pionka' }

export function Chess2({ poczatek, onMenu, onRewanz }: Props) {
  const { opcje, otworz } = useOpcje()
  const ruchome = useRuchome()
  const [partia, setPartia] = useState(poczatek)
  const [blad, setBlad] = useState('')
  const [wybrane, setWybrane] = useState<string | null>(null)
  const [promocja, setPromocja] = useState<{ z: string; na: string } | null>(null)
  const [podglad, setPodglad] = useState<number | null>(null)
  const [obrocona, setObrocona] = useState(false)
  const [przerwana, setPrzerwana] = useState(false)
  const [poddaje, setPoddaje] = useState(-1)

  const utrwal = (p: Partia) => {
    try { zapiszPartie(localStorage, { ...p, znajomy: { ...p.znajomy!, zapisano: Date.now() } }) }
    catch { setBlad('Nie udało się zapisać partii (pełna pamięć przeglądarki?).') }
  }
  const zmien = (f: (p: Partia) => Partia) => setPartia((p) => { const po = f(p); if (po !== p) utrwal(po); return po })
  const zn = partia.znajomy!
  const zmienZnajomego = (co: Partial<NonNullable<Partia['znajomy']>>) => zmien((p) => ({ ...p, znajomy: { ...p.znajomy!, ...co } }))
  const usun = () => { try { usunPartie(localStorage, partia.id) } catch { /* zostanie zapisana */ } }
  const lacznosc = useZnajomy(partia, { zmien, rewanz: onRewanz, przerwana: () => { usun(); setPrzerwana(true) }, blad: setBlad })

  const ile = partia.ruchy.length
  const stan = useMemo(() => wynikPartii(partia), [partia.ruchy, partia.poddana, partia.poddalRywal, partia.porzucil, partia.remis, partia.naCzas]) // eslint-disable-line react-hooks/exhaustive-deps
  const ogladany = podglad === null || podglad >= ile ? null : podglad
  const uci = partia.ruchy.map((r) => r.uci)
  const widoczny = ogladany ?? ile
  const teraz = useMemo(() => odtworz2(ziarno(partia), uci), [uci.join(' ')]) // eslint-disable-line react-hooks/exhaustive-deps
  const widok = useMemo(() => (ogladany === null ? teraz : odtworz2(ziarno(partia), uci.slice(0, ogladany))), [teraz, ogladany]) // eslint-disable-line react-hooks/exhaustive-deps
  const los = losuj(ziarno(partia))
  const ja = partia.kolorGracza
  const moja = los[ja].postac
  const ujawnione: Ujawnienie[] = widok.ruchy.flatMap((r) => r.ujawnione)
  const tura = teraz.stan.tura
  const mojRuch = !stan && !przerwana && !!zn.jest && tura === partia.kolorGracza && ogladany === null

  useEffect(() => { setWybrane(null); setPromocja(null); setPodglad(null) }, [ile, !!stan])

  const stronaZegara = partia.zegar && ile > 0 && zn.jest && !stan && !przerwana ? tura : null
  useEffect(() => {
    if (!stronaZegara) return
    let ostatnio = performance.now()
    const tik = () => {
      const t = performance.now()
      const ms = t - ostatnio
      ostatnio = t
      // o końcu czasu rywala decyduje jego urządzenie
      setPartia((p) => (p.zegar && stronaZegara !== p.kolorGracza ? { ...p, zegar: uplyw(p.zegar, stronaZegara, ms) } : tyknij(p, stronaZegara, ms)))
    }
    const t = setInterval(tik, 100)
    return () => { clearInterval(t); tik() }
  }, [stronaZegara])
  useEffect(() => { if (partia.naCzas) utrwal(partia) }, [partia.naCzas]) // eslint-disable-line react-hooks/exhaustive-deps

  // zapis przy wyjściu; po powrocie mój zegar nadrabia czas, w którym strona była zamknięta
  useEffect(() => {
    const od = poczatek.znajomy!.zapisano
    if (od && poczatek.znajomy!.jest && poczatek.zegar && poczatek.ruchy.length && !stan && tura === poczatek.kolorGracza)
      zmien((p) => (p === poczatek ? tyknij(p, p.kolorGracza, Date.now() - od) : p))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!ile) return dzwiek('start')
    const r = teraz.ruchy.at(-1)!
    dzwiek(wSzachu(teraz.stan) ? 'szach' : r.zbite.length ? 'bicie' : 'ruch')
  }, [ile]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (stan) dzwiek('koniec', 0.25) }, [!!stan]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    document.title = stan ? 'Koniec partii' : mojRuch ? '● Twój ruch' : 'chess_v2'
    return () => { document.title = 'Trener szachowy' }
  }, [!!stan, mojRuch]) // eslint-disable-line react-hooks/exhaustive-deps

  useKlawisze((e) => {
    if (e.key === 'x') { setObrocona((o) => !o); return true }
    if (e.key === 'Escape' && wybrane) { setWybrane(null); return true }
    const cel = celStrzalki(e.key, widoczny, ile)
    if (cel === null || !ile) return false
    setWybrane(null)
    setPodglad(cel >= ile ? null : cel)
    return true
  })

  function zagraj(u: string) {
    zmien((p) => (p.ruchy.length === ile ? dodajRuch(p, u) : p))
  }
  function sprobuj(z: string, na: string): boolean {
    if (!mojRuch || !cele(teraz.stan, z).includes(na)) return false
    setWybrane(null)
    // zawsze pytamy: w tym trybie można awansować także na dziwną postać
    if (czyPromocja(teraz.stan, z, na)) { setPromocja({ z, na }); return false }
    zagraj(z + na)
    return true
  }

  const orientacja = (partia.kolorGracza === 'w') !== obrocona ? 'white' : 'black'
  // przed końcem partii przebrania rywala udają zwykłe figury; własne widać z przerywaną ramką
  const pola = stan ? widok.stan.pola : widziane(widok.stan.pola, ja)
  const pozycja = Object.fromEntries(pola.flatMap((f, i) => (f ? [[nazwaPola(i), { pieceType: kodFigury(f) }]] : [])))
  const style: Record<string, React.CSSProperties> = {}
  const ostatni = uci[widoczny - 1]
  if (ostatni) for (const p of [ostatni.slice(0, 2), ostatni.slice(2, 4)]) style[p] = { backgroundColor: 'rgba(255, 235, 60, .5)' }
  // pola, na których coś zginęło w ostatnim ruchu (zbite i zmiażdżone)
  for (const i of widok.ruchy[widoczny - 1]?.zbite ?? []) style[nazwaPola(i)] = { backgroundColor: 'rgba(235, 97, 80, .6)' }
  if (!stan) widok.stan.pola.forEach((f, i) => {
    if (f?.ukryta && f.k === ja) style[nazwaPola(i)] = { ...style[nazwaPola(i)], outline: '3px dashed rgba(40, 90, 220, .9)', outlineOffset: -4 }
  })
  if (wSzachu(widok.stan)) {
    const krol = widok.stan.pola.findIndex((f) => f?.t === 'k' && f.k === widok.stan.tura)
    style[nazwaPola(krol)] = { background: 'radial-gradient(circle, rgba(230,40,30,.9) 25%, transparent 75%)' }
  }
  if (wybrane) {
    style[wybrane] = { ...style[wybrane], backgroundColor: 'rgba(255, 235, 60, .7)' }
    if (opcje.legalne) for (const na of cele(teraz.stan, wybrane)) {
      style[na] = { ...style[na], backgroundImage: teraz.stan.pola[numer(na)]
        ? 'radial-gradient(circle, transparent 62%, rgba(0,0,0,.25) 63%, rgba(0,0,0,.25) 72%, transparent 73%)'
        : 'radial-gradient(circle, rgba(0,0,0,.25) 22%, transparent 23%)' }
    }
  }

  const rywalKolor = kolorRywala(partia.kolorGracza)
  const propozycja = propozycjaRywala(partia)
  const mozePrzerwac = ile < 2
  const mozeWygrac = !!zn.jest && !stan && !przerwana && lacznosc.siec && (lacznosc.nieobecny >= 60 || (lacznosc.nieobecny > 0 && partia.zegar?.[rywalKolor] === 0))
  const odpowiedzNaRemis = (tak: boolean) =>
    zmien((p) => ({ ...p, remis: tak || undefined, znajomy: { ...p.znajomy!, ...(tak ? { przyjalem: propozycja! } : { odrzucilem: propozycja! }) } }))

  const gracz = (strona: 'w' | 'b') => {
    const moje = strona === ja
    const widacPostac = moje || !!stan || ujawnione.some((u) => u.k === strona && u.t === los[strona].postac)
    return (
      <div className="gracz">
        <span className={`awatar ${strona}`}><Obrazek kod={strona + (widacPostac ? los[strona].postac : 'P')} /></span>
        <div><b>{moje ? 'Ty' : <>Znajomy {zn.jest && !stan && lacznosc.nieobecny > 0 && <small>rozłączony od {lacznosc.nieobecny} s</small>}</>}</b></div>
        {!moje && zn.jest && partia.zegar && !stan && (
          <button className="bonus" title="Dodaj znajomemu 15 sekund" onClick={() => zmien((p) => ({ ...p, zegar: { ...p.zegar!, [strona]: p.zegar![strona] + BONUS_MS }, znajomy: { ...p.znajomy!, dalem: p.znajomy!.dalem + 1 } }))}>+15 s</button>
        )}
        {partia.zegar && <span className={`zegar${stronaZegara === strona ? ' idzie' : ''}`} data-strona={strona}>{napisCzasu(partia.zegar[strona])}</span>}
      </div>
    )
  }

  const pary = []
  for (let i = 0; i < ile; i += 2) pary.push(i)

  return (
    <>
      <Naglowek tytul="chess_v2" onMenu={onMenu}><button onClick={otworz}>Ustawienia</button></Naglowek>
      <main className="gra chess2" data-kolor={partia.kolorGracza} data-ruch-gracza={mojRuch} data-ruchy={ile} data-koniec={stan?.powod ?? ''} data-postac={moja}>
        <div className="srodek">
          {gracz(obrocona ? partia.kolorGracza : rywalKolor)}
          <div className="plansza">
            <Chessboard
              options={{
                id: 'chess2',
                pieces: FIGURY_V2,
                position: pozycja,
                boardOrientation: orientacja,
                squareStyles: style,
                animationDurationInMs: 200,
                showAnimations: ruchome,
                showNotation: opcje.wspolrzedne,
                lightSquareStyle: { backgroundColor: PLANSZE[opcje.plansza].jasne },
                darkSquareStyle: { backgroundColor: PLANSZE[opcje.plansza].ciemne },
                canDragPiece: ({ piece }) => mojRuch && piece.pieceType[0] === partia.kolorGracza,
                onPieceDrop: ({ sourceSquare, targetSquare }) => !!targetSquare && sprobuj(sourceSquare, targetSquare),
                onSquareClick: ({ square }) => {
                  if (!mojRuch) return
                  if (wybrane && sprobuj(wybrane, square)) return
                  setWybrane(teraz.stan.pola[numer(square)]?.k === tura && square !== wybrane ? square : null)
                },
              }}
            />
            {promocja && (
              <div className="wybor-promocji" role="dialog" aria-label="Wybierz figurę">
                {PROMOCJE.map((f) => (
                  <button key={f} onClick={() => { zagraj(promocja.z + promocja.na + f.toLowerCase()); setPromocja(null) }}><Obrazek kod={tura + f.toUpperCase()} />{nazwaFigury(f)}</button>
                ))}
                <button className="anuluj" onClick={() => setPromocja(null)}>Anuluj</button>
              </div>
            )}
          </div>
          {gracz(obrocona ? rywalKolor : partia.kolorGracza)}
        </div>

        <aside>
          <TytulPanelu tytul="chess_v2" />
          <div className="postac">
            <Obrazek kod={ja + moja} />
            <p><b>Twoja postać: {POSTACIE[moja].nazwa}</b> ({POSTACIE[moja].skrot}), udaje {los[ja].kolumna === 1 || los[ja].kolumna === 6 ? 'skoczka' : 'gońca'}<br />{POSTACIE[moja].opis}</p>
          </div>
          <p className="uwaga">Pionek z kolumny {'abcdefgh'[los[ja].pion]} to tak naprawdę Twój hetman. Przerywana ramka: rywal widzi przebranie. Figura zdradza się, gdy zrobi ruch niemożliwy dla przebrania albo gdy zagraża królowi.</p>
          {ujawnione.length > 0 && (
            <ul className="ujawnione" aria-live="polite">
              {ujawnione.map((u, i) => (
                <li key={i}><Obrazek kod={u.k + u.t.toUpperCase()} /><span><b>{u.k === ja ? 'Twój' : 'Rywala'}: {nazwaFigury(u.t)}</b> udawał {UDAWAL[u.udawal]}{u.zbita ? ' i zginął w przebraniu' : ''}</span></li>
              ))}
            </ul>
          )}
          <details className="wszystkie-postacie">
            <summary>Wszystkie postacie (rywal ma inną niż Ty)</summary>
            {(Object.keys(POSTACIE) as Postac[]).map((p) => <p key={p}><b>{POSTACIE[p].nazwa}:</b> {POSTACIE[p].opis}</p>)}
          </details>
          {przerwana && <p className="alarm">Znajomy przerwał partię przed rozpoczęciem.</p>}
          {!zn.jest && !przerwana && (
            <div className="zaproszenie">
              <p>Podaj znajomemu ten kod:</p>
              <output data-kod={zn.kod}>{zn.kod}</output>
              <button onClick={() => void navigator.clipboard?.writeText(zn.kod).catch(() => {})}>Kopiuj kod</button>
              <p className="uwaga">{lacznosc.siec ? 'Czekam, aż dołączy. Zostaw tę stronę otwartą.' : 'Łączę z serwerem...'}</p>
            </div>
          )}
          {zn.jest && !lacznosc.siec && <p className="alarm">Brak połączenia. Ruchy wyślą się, gdy wróci internet.</p>}
          {blad && <p className="alarm">{blad}</p>}
          {propozycja !== null && (
            <div className="propozycja" role="alert">
              <p><b>Znajomy proponuje remis.</b></p>
              <div className="przyciski"><button className="glowny" onClick={() => odpowiedzNaRemis(true)}>Przyjmij remis</button><button onClick={() => odpowiedzNaRemis(false)}>Odrzuć</button></div>
            </div>
          )}
          {!stan && zn.proponuje !== undefined && zn.proponuje >= ile - 1 && <p className="uwaga">{zn.rywalOdrzucil === zn.proponuje ? 'Znajomy odrzucił remis.' : 'Zaproponowałeś remis.'}</p>}
          {mozeWygrac && (
            <div className="propozycja">
              <p>Znajomy nie odpowiada.</p>
              <button onClick={() => zmien((p) => ({ ...p, porzucil: rywalKolor }))}>Przyjmij wygraną</button>
            </div>
          )}
          <div className="werdykt" aria-live="polite">
            {stan ? (
              <>
                <h2>Koniec partii <small>{stan.wynik.replaceAll('1/2', '½')}, {stan.powod}</small></h2>
                <div className="przyciski">
                  <button className="glowny" disabled={zn.rewanz && !zn.rywalRewanz} onClick={() => (zn.rywalRewanz ? onRewanz(rewanzZnajomych(partia)) : zmienZnajomego({ rewanz: true }))}>
                    {zn.rywalRewanz ? 'Przyjmij rewanż' : zn.rewanz ? 'Czekam na znajomego...' : 'Rewanż (nowa postać)'}
                  </button>
                  <button onClick={onMenu}>Wyjdź do menu</button>
                </div>
              </>
            ) : zn.jest && !przerwana && <p>{tura === partia.kolorGracza ? 'Twój ruch.' : 'Rusza się znajomy.'}</p>}
            {przerwana && <button className="glowny" onClick={onMenu}>Wyjdź do menu</button>}
          </div>

          <ol className="ruchy">
            {pary.slice().reverse().map((i) => (
              <li key={i}>
                <i>{i / 2 + 1}.</i>
                {[i, i + 1].map((j) => partia.ruchy[j] && (
                  <button key={j} className={ogladany === j + 1 ? 'biezacy' : ''} onClick={() => setPodglad(j + 1 >= ile ? null : j + 1)}>{partia.ruchy[j].san}</button>
                ))}
              </li>
            ))}
          </ol>
          {ile > 0 && (
            <div className="przewijanie">
              <button aria-label="Na początek" disabled={ogladany === 0} onClick={() => setPodglad(0)}><Ikona nazwa="poczatek" /></button>
              <button aria-label="Poprzedni ruch" disabled={ogladany === 0} onClick={() => setPodglad(widoczny - 1)}><Ikona nazwa="wstecz" /></button>
              <button aria-label="Następny ruch" disabled={ogladany === null} onClick={() => setPodglad(widoczny + 1)}><Ikona nazwa="dalej" /></button>
              <button aria-label="Na koniec" disabled={ogladany === null} onClick={() => setPodglad(null)}><Ikona nazwa="koniec" /></button>
            </div>
          )}

          <div className="narzedzia">
            {!stan && !przerwana && mozePrzerwac && <button onClick={() => { lacznosc.przerwij(); usun(); onMenu() }}><Ikona nazwa="poddaj" />Przerwij</button>}
            {!stan && !przerwana && !mozePrzerwac && (
              <>
                <button disabled={!zn.jest || (zn.proponuje !== undefined && zn.proponuje >= ile - 1) || propozycja !== null} onClick={() => zmienZnajomego({ proponuje: ile })}><Ikona nazwa="remis" />Remis</button>
                <button className={poddaje === ile ? 'grozne' : ''} onBlur={() => setPoddaje(-1)}
                  onClick={() => (poddaje !== ile ? setPoddaje(ile) : zmien((p) => ({ ...p, poddana: true })))}><Ikona nazwa="poddaj" />{poddaje === ile ? 'Na pewno?' : 'Poddaję'}</button>
              </>
            )}
            <button onClick={() => setObrocona(!obrocona)} aria-pressed={obrocona}><Ikona nazwa="obroc" />Obróć</button>
          </div>
          {zn.jest && <Czat lista={zn.czat} wyslij={(tekst) => zmienZnajomego({ czat: [...zn.czat, { n: Date.now(), t: Date.now(), tekst, moja: true }] })} />}
        </aside>
      </main>
    </>
  )
}
