import { Chess, type PieceSymbol, type Square } from 'chess.js'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Chessboard } from 'react-chessboard'
import { dzwiekRuchu } from '../logika/dzwiek'
import { figuraKlawisza, nastepnaFigura } from '../logika/klawisze'
import { PLANSZE } from '../logika/opcje'
import { celePremove, kolorNaPolu, poPremove, uciPremove } from '../logika/premove'
import { NAZWY, type Etykieta } from '../logika/ocena'
import { celRoszady, ruchMiedzy } from '../logika/szachy'
import { graj } from './dzwieki'
import { useOpcje, useRuchome } from './Ustawienia'
import { Figura } from './Ikona'
import { useKlawisze } from './klawiatura'
import { Konfetti } from './Konfetti'
import { Znaczek } from './Znaczek'

export interface Strzalka { startSquare: string; endSquare: string; color: string }

interface Props {
  fen: string
  orientacja: 'white' | 'black'
  /** czy można teraz ruszać stroną, która jest na ruchu */
  aktywna: boolean
  onRuch: (uci: string) => void
  /** na ślepo: figur i ich pól nie widać, ruch to dwa kliknięcia */
  slepa?: boolean
  /** na ślepo: kliknięte pola nie dały legalnego ruchu */
  onNielegalny?: () => void
  /** wskazywanie pól zamiast ruszania figurami */
  onPole?: (pole: string) => void
  ostatni?: string
  znaczek?: { pole: string; etykieta: Etykieta }
  strzalki: Strzalka[]
  /** pola wyróżnione przez podpowiedź */
  wskazane?: string[]
  /** kolor pól ostatniego ruchu (np. od jego oceny) */
  kolorOstatniego?: string
  /** pola ostatniego słabszego ruchu gracza */
  podkreslone?: string
  /** planowanie ruchów na turze rywala */
  premove?: { kolor: 'w' | 'b'; lista: string[]; dodaj: (uci: string) => void; wyczysc: () => void }
  /** jednorazowa reakcja planszy; nowe `nr` odtwarza ją jeszcze raz */
  reakcja?: { typ: 'dobrze' | 'zle' | 'wygrana'; nr: string | number }
}

/** ms; figura ma być na miejscu, zanim gracz sięgnie po następną */
const CZAS_RUCHU = 200

/** Zegar odświeża partię 10 razy na sekundę, a plansza ma 64 pola: rysujemy ją od nowa tylko, gdy zmieni się coś na niej. */
export function Plansza(p: Props) {
  const najnowsze = useRef(p)
  najnowsze.current = p
  const { onRuch: _, onPole, onNielegalny, premove, ...dane } = p
  const klucz = JSON.stringify([dane, premove && [premove.kolor, premove.lista]])
  return useMemo(() => (
    <Wnetrze {...p} onRuch={(uci) => najnowsze.current.onRuch(uci)} onNielegalny={() => najnowsze.current.onNielegalny?.()} onPole={onPole && ((pole) => najnowsze.current.onPole?.(pole))}
      premove={premove && { ...premove, dodaj: (uci) => najnowsze.current.premove?.dodaj(uci), wyczysc: () => najnowsze.current.premove?.wyczysc() }} />
  ), [klucz]) // eslint-disable-line react-hooks/exhaustive-deps
}

interface Efekt { nr: number; pole: string; typ: 'bicie' | 'promocja'; figura?: string; zwloka: number }

function Wnetrze({ fen, orientacja, aktywna, onRuch, ostatni, znaczek, strzalki, wskazane, premove, kolorOstatniego, podkreslone, reakcja, onPole, slepa, onNielegalny }: Props) {
  const { opcje } = useOpcje()
  const ruchome = useRuchome()
  const ramka = useRef<HTMLDivElement>(null)
  const [efekt, setEfekt] = useState<Efekt | null>(null)
  const upuszczona = useRef(false) // przeciągnięta figura jest już na miejscu
  // pola zaznaczone prawym przyciskiem, jak na chess.com
  const [czerwone, setCzerwone] = useState<{ fen: string; pola: string[] }>({ fen: '', pola: [] })
  const [wybor, setWybor] = useState<{ pole: Square; fen: string } | null>(null)
  const [pierwsze, setPierwsze] = useState<{ pole: string; fen: string } | null>(null) // na ślepo: skąd
  const [promocja, setPromocja] = useState<{ from: string; to: string; fen: string } | null>(null)
  const gra = new Chess(fen)
  const planuje = !aktywna && !!premove
  // pozycja z już zaplanowanymi ruchami
  const widoczny = premove?.lista.length ? premove.lista.reduce(poPremove, fen) : fen
  const mojKolor = aktywna ? gra.turn() : planuje ? premove.kolor : null
  // w partii wybór figury przetrwa ruch rywala, jak na chess.com; gdzie indziej dotyczy jednej pozycji
  const wybrane = wybor && mojKolor && (premove || wybor.fen === fen) && kolorNaPolu(widoczny, wybor.pole) === mojKolor ? wybor.pole : null
  const ruchy = wybrane && aktywna ? gra.moves({ square: wybrane, verbose: true }).map((r) => ({ to: r.to as string, bicie: !!r.captured }))
    : wybrane ? celePremove(widoczny, wybrane).map((to) => ({ to, kolor: kolorNaPolu(widoczny, to) })).filter((r) => r.kolor !== mojKolor).map((r) => ({ to: r.to, bicie: !!r.kolor }))
      : []

  // dźwięk przy każdym ruchu na planszy, także ruchu rywala
  const poprzedni = useRef(fen)
  useEffect(() => {
    const przed = poprzedni.current
    poprzedni.current = fen
    const zwloka = upuszczona.current ? 0 : CZAS_RUCHU - 40
    upuszczona.current = false
    if (przed === fen || !ostatni) return
    graj(dzwiekRuchu(przed, fen, ostatni))
    const m = ruchome ? ruchMiedzy(przed, fen, ostatni) : null
    const zbite = m?.captured && { typ: 'bicie' as const, figura: (m.color === 'w' ? 'b' : 'w') + m.captured.toUpperCase(), pole: m.isEnPassant() ? m.to[0] + m.from[1] : m.to }
    const nowy = zbite || (m?.promotion ? { typ: 'promocja' as const, pole: m.to } : null)
    setEfekt((e) => (nowy ? { ...nowy, nr: (e?.nr ?? 0) + 1, zwloka } : e && null))
  }, [fen]) // eslint-disable-line react-hooks/exhaustive-deps

  // obrót planszy i drgnięcie po złym ruchu
  const strona = useRef(orientacja)
  useEffect(() => {
    if (strona.current !== orientacja && ruchome) ramka.current!.animate([{ opacity: .2, transform: 'scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.22, 1, .36, 1)' })
    strona.current = orientacja
  }, [orientacja]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (reakcja?.typ === 'zle' && ruchome) ramka.current!.animate([0, -7, 6, -4, 2, 0].map((x) => ({ transform: `translateX(${x}px)` })), { duration: 340, easing: 'ease-out' })
  }, [reakcja?.typ, reakcja?.nr]) // eslint-disable-line react-hooks/exhaustive-deps

  // K, Q, R, B, N, P wybiera figurę, spacja następną taką samą
  const zKlawiatury = useRef(false)
  useKlawisze((e) => {
    if (e.key === 'Tab') zKlawiatury.current = false
    if (e.key === 'Escape' && wybrane) { setWybor(null); return true }
    if (!mojKolor || e.repeat) return false
    const spacja = e.key === ' '
    // spacja na zaznaczonym przycisku dalej go naciska, chyba że przed chwilą wybrano figurę literą
    if (spacja && (!wybrane || (!zKlawiatury.current && e.target !== document.body && !ramka.current!.contains(e.target as Node)))) return false
    const typ: PieceSymbol | null = spacja ? new Chess(widoczny, { skipValidation: true }).get(wybrane!)!.type : figuraKlawisza(e.key)
    const cel = typ && nastepnaFigura(widoczny, mojKolor, typ, wybrane)
    if (!cel) return false
    zKlawiatury.current = true
    setWybor({ pole: cel, fen })
    return true
  })

  function sprobuj(from: string, na: string): boolean {
    if (planuje) {
      const uci = uciPremove(widoczny, from, na)
      if (!uci) return false
      setWybor(null)
      graj('premove')
      premove.dodaj(uci)
      return true
    }
    if (!aktywna) return false
    const to = celRoszady(gra, from as Square, na as Square)
    const m = gra.moves({ verbose: true }).filter((x) => x.from === from && x.to === to)
    if (!m.length) return false
    setWybor(null)
    if (m[0].promotion) {
      if (opcje.hetman) { onRuch(from + to + 'q'); return true }
      setPromocja({ from, to, fen })
      return false
    }
    onRuch(from + to)
    return true
  }

  const style: Record<string, React.CSSProperties> = {}
  const zolte = { backgroundColor: 'rgba(255, 235, 60, .5)' }
  if (ostatni) for (const p of [ostatni.slice(0, 2), ostatni.slice(2, 4)]) style[p] = kolorOstatniego ? { backgroundColor: kolorOstatniego } : zolte
  for (const u of premove?.lista ?? []) for (const p of [u.slice(0, 2), u.slice(2, 4)]) style[p] = { backgroundColor: 'rgba(225, 60, 60, .6)' }
  if (podkreslone) for (const p of [podkreslone.slice(0, 2), podkreslone.slice(2, 4)]) style[p] = { backgroundColor: 'rgba(240, 150, 30, .7)' }
  // --skala unosi wybraną figurę (animacje.css)
  if (wybrane) style[wybrane] = { ...zolte, '--skala': 1.12 } as React.CSSProperties
  for (const r of opcje.legalne ? ruchy : []) {
    const wejscie = { animation: 'kropki .2s var(--ruch) backwards', backgroundPosition: 'center', backgroundRepeat: 'no-repeat' }
    style[r.to] = r.bicie
      ? { ...style[r.to], ...wejscie, backgroundImage: 'radial-gradient(circle, transparent 62%, rgba(0,0,0,.2) 63%, rgba(0,0,0,.2) 72%, transparent 73%)' }
      : { ...style[r.to], ...wejscie, backgroundImage: 'radial-gradient(circle, rgba(0,0,0,.2) 22%, transparent 23%)' }
  }

  if (czerwone.fen === fen) for (const p of czerwone.pola) style[p] = { ...style[p], backgroundColor: 'rgba(235, 97, 80, .75)' }
  for (const p of wskazane ?? []) style[p] = { ...style[p], boxShadow: 'inset 0 0 0 5px #4f9e3a' }

  if (slepa) {
    for (const k of Object.keys(style)) delete style[k]
    if (pierwsze?.fen === fen) style[pierwsze.pole] = zolte
  }

  const naPlanszy = (pole: string) => {
    const x = pole.charCodeAt(0) - 97
    const y = Number(pole[1]) - 1
    return { left: (orientacja === 'white' ? x : 7 - x) * 12.5, top: (orientacja === 'white' ? 7 - y : y) * 12.5 }
  }
  const rogZnaczka = znaczek && naPlanszy(znaczek.pole)
  const szach = !slepa && widoczny === fen && gra.isCheck()

  return (
    <div className={slepa ? 'plansza slepa' : 'plansza'} ref={ramka} data-wybrane={(slepa ? pierwsze?.pole : wybrane) ?? ''} data-szach={szach ? gra.turn() : undefined} data-mat={szach && gra.isCheckmate() ? gra.turn() : undefined}>
      <Chessboard
        options={{
          id: 'glowna',
          position: widoczny,
          boardOrientation: orientacja,
          squareStyles: style,
          arrows: strzalki,
          // prawy przycisk i przeciągnięcie rysuje strzałkę; lewy klik ją czyści
          allowDrawingArrows: true,
          onSquareRightClick: ({ square }) => {
            if (premove?.lista.length) return premove.wyczysc()
            setCzerwone((c) => {
              const pola = c.fen === fen ? c.pola : []
              return { fen, pola: pola.includes(square) ? pola.filter((x) => x !== square) : [...pola, square] }
            })
          },
          animationDurationInMs: CZAS_RUCHU,
          showAnimations: ruchome,
          showNotation: opcje.wspolrzedne,
          lightSquareStyle: { backgroundColor: PLANSZE[opcje.plansza].jasne },
          darkSquareStyle: { backgroundColor: PLANSZE[opcje.plansza].ciemne },
          alphaNotationStyle: { fontSize: 'var(--numery)', position: 'absolute', bottom: 1, right: 3, userSelect: 'none' },
          numericNotationStyle: { fontSize: 'var(--numery)', position: 'absolute', top: 1, left: 2, userSelect: 'none' },
          darkSquareNotationStyle: { color: PLANSZE[opcje.plansza].jasne },
          lightSquareNotationStyle: { color: PLANSZE[opcje.plansza].ciemne },
          canDragPiece: ({ piece }) => !slepa && piece.pieceType[0] === mojKolor,
          onPieceDrop: ({ sourceSquare, targetSquare }) => {
            const ok = !!targetSquare && sprobuj(sourceSquare, targetSquare)
            upuszczona.current = ok && aktywna
            return ok
          },
          onSquareClick: ({ square }) => {
            setCzerwone({ fen, pola: [] })
            zKlawiatury.current = false
            if (onPole) return onPole(square)
            if (slepa) {
              if (!aktywna) return
              // promocja na ślepo zawsze na hetmana; inną figurę wpisuje się słownie
              if (pierwsze?.fen !== fen) return setPierwsze({ pole: square, fen })
              setPierwsze(null)
              if (square === pierwsze.pole) return
              const to = celRoszady(gra, pierwsze.pole as Square, square as Square)
              const m = gra.moves({ verbose: true }).find((x) => x.from === pierwsze.pole && x.to === to && (!x.promotion || x.promotion === 'q'))
              return m ? onRuch(m.from + m.to + (m.promotion ?? '')) : onNielegalny?.()
            }
            if (!mojKolor) return
            const kolor = kolorNaPolu(widoczny, square)
            // klik we własną figurę zmienia wybór, chyba że to roszada
            const wlasna = planuje && kolor === mojKolor && !(gra.get(wybrane ?? 'a1')?.type === 'k' && gra.get(square as Square)?.type === 'r')
            if (wybrane && !wlasna && sprobuj(wybrane, square)) return
            setWybor(kolor === mojKolor && square !== wybrane ? { pole: square as Square, fen } : null)
          },
        }}
      />
      {efekt && ruchome && !slepa && (
        <div key={efekt.nr} className={`efekt ${efekt.typ}`} aria-hidden style={{ left: `${naPlanszy(efekt.pole).left}%`, top: `${naPlanszy(efekt.pole).top}%`, '--zwloka': `${efekt.zwloka}ms` } as React.CSSProperties}>
          {efekt.figura && <Figura kod={efekt.figura} />}
        </div>
      )}
      {reakcja && reakcja.typ !== 'zle' && ruchome && <div key={`${reakcja.typ}${reakcja.nr}`} className="blask" aria-hidden>{reakcja.typ === 'wygrana' && <Konfetti />}</div>}
      {znaczek && (
        <div key={`${znaczek.pole}${znaczek.etykieta}`} className="znaczek-na-planszy" data-etykieta={znaczek.etykieta} style={{ left: `${rogZnaczka!.left + 12.5}%`, top: `${rogZnaczka!.top}%` }} title={NAZWY[znaczek.etykieta]}>
          <Znaczek etykieta={znaczek.etykieta} />
        </div>
      )}
      {aktywna && promocja?.fen === fen && (
        <div className="promocja" role="dialog" aria-label="Wybierz figurę" style={{ left: `${(orientacja === 'white' ? promocja.to.charCodeAt(0) - 97 : 104 - promocja.to.charCodeAt(0)) * 12.5}%`, ...((promocja.to[1] === '8') === (orientacja === 'white') ? { top: 0 } : { bottom: 0, flexDirection: 'column-reverse' }) }}>
          {([['q', 'Hetman'], ['r', 'Wieża'], ['b', 'Goniec'], ['n', 'Skoczek']] as const).map(([f, nazwa]) => (
            <button key={f} onClick={() => { onRuch(promocja.from + promocja.to + f); setPromocja(null) }} aria-label={nazwa}><Figura kod={gra.turn() + f.toUpperCase()} /></button>
          ))}
          <button className="anuluj" aria-label="Anuluj" onClick={() => setPromocja(null)}>×</button>
        </div>
      )}
    </div>
  )
}
