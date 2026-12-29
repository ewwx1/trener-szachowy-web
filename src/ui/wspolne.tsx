import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Ksiazka } from '../logika/ksiazka'
import { bezOceny, type Partia } from '../logika/partia'
import { ocenBrakujace, stronaRuchu } from '../logika/przeglad'
import { analizaPrzed, type Ocena } from '../logika/sedzia'
import { koniec, odtworz, WARTOSC, type Pozycja } from '../logika/szachy'
import type { Linia } from '../logika/uci'
import { wyjasnij, type DaneBledu } from '../logika/wyjasnienie'
import type { Bot, Sedzia } from '../silniki/przegladarka'
import { Figura, Ikona } from './Ikona'
import type { Strzalka } from './Plansza'

/** szacunek poziomu gracza w skali Lichess (ok. 1000 chess.com) */
export const ELO_GRACZA = 1450

export const KOLORY = { najlepszy: '#4f9e3a', ludzki: '#e8912d', zle: '#d5423c' }

export interface Silniki { sf: Sedzia; bot: Bot; ksiazka: Ksiazka; botGotowy: boolean; postepBota: number }

/** Napis na czas pobierania bota; bez niego wyszarzony przycisk wygląda jak błąd. */
export const ladujeBota = (procent: number) => `Ładuję bota...${procent ? ` ${procent}%` : ''}`

export const strzalka = (u: string, color: string): Strzalka => ({ startSquare: u.slice(0, 2), endSquare: u.slice(2, 4), color })

export function Naglowek({ tytul, onMenu, children }: { tytul: string; onMenu: () => void; children?: React.ReactNode }) {
  return (
    <nav className="pasek-gorny">
      <button className="wstecz" onClick={onMenu}><Ikona nazwa="wstecz" />Menu</button>
      <h1>{tytul}</h1>
      <div>{children}</div>
    </nav>
  )
}

/** Tytuł w panelu obok planszy: na szerokim ekranie zastępuje górny pasek. */
export const TytulPanelu = ({ tytul, children }: { tytul: string; children?: React.ReactNode }) => <header className="tytul-panelu"><h1>{tytul}</h1>{children}</header>

/** Napis nad opisem, gdy strzałkami oglądasz wcześniejszą pozycję. */
export const Podglad = ({ wroc }: { wroc: () => void }) => <p className="podglad"><span>Oglądasz wcześniejszą pozycję.</span><button onClick={wroc}>Wróć</button></p>

const NA_START = { p: 8, n: 2, b: 2, r: 2, q: 1 } as const
/** Zbite figury rywala i przewaga materialna, policzone z pozycji. */
export function Zbite({ fen, strona }: { fen: string; strona: 'w' | 'b' }) {
  const ile = (f: string) => fen.split(' ')[0].split(f).length - 1
  const rodzaje = Object.keys(NA_START) as (keyof typeof NA_START)[]
  const wartosc = (k: 'w' | 'b') => rodzaje.reduce((s, f) => s + WARTOSC[f] * ile(k === 'w' ? f.toUpperCase() : f), 0)
  const rywal = strona === 'w' ? 'b' : 'w'
  const przewaga = wartosc(strona) - wartosc(rywal)
  return (
    <span className="zbite">
      {rodzaje.map((f) => {
        const n = Math.max(0, NA_START[f] - ile(rywal === 'w' ? f.toUpperCase() : f))
        return n > 0 && <span key={f}>{Array.from({ length: n }, (_, i) => <Figura key={i} kod={rywal + f.toUpperCase()} />)}</span>
      })}
      {przewaga > 0 && <small>+{przewaga}</small>}
    </span>
  )
}

export function Segment<T extends string>({ opcje, wartosc, zmien, nazwa }: {
  opcje: readonly (readonly [T, string])[]; wartosc: T; zmien: (w: T) => void; nazwa: string
}) {
  return (
    <div className="segment suwak" role="radiogroup" aria-label={nazwa} style={{ '--ile': opcje.length, '--ktory': opcje.findIndex(([k]) => k === wartosc) } as React.CSSProperties}>
      {opcje.map(([k, n]) => (
        <button key={k} role="radio" aria-checked={wartosc === k} onClick={() => zmien(k)}>{n}</button>
      ))}
    </div>
  )
}

/** Analiza Stockfisha z pamięcią ostatniej pozycji, żeby nie liczyć jej dwa razy. */
export function useAnaliza(sf: Sedzia) {
  const pamiec = useRef<{ klucz: string; linie: Promise<Linia[]> } | null>(null)
  return useCallback((p: Pozycja) => {
    const klucz = `${p.start ?? ''}:${p.ruchy.join(' ')}`
    if (pamiec.current?.klucz !== klucz) {
      sf.przerwij() // nowa pozycja: poprzednia analiza już się nie przyda
      pamiec.current = { klucz, linie: analizaPrzed(sf, p) }
    }
    return pamiec.current.linie
  }, [sf])
}

/** Co popsuł ruch i co dawał lepszy, słowami. */
export function Wyjasnienie({ fen, uci, o, samSkutek }: { fen: string; uci: string; o: DaneBledu; samSkutek?: boolean }) {
  const w = useMemo(() => wyjasnij(fen, uci, o), [fen, uci, o])
  return <div className="wyjasnienie"><p>{w.skutek}</p>{!samSkutek && <p>{w.lepiej}</p>}</div>
}

/** Po partii bez podpowiedzi liczy oceny ruchów gracza, jedna po drugiej. */
export function useOcenyPoPartii(sf: Sedzia | null, ksiazka: Ksiazka | null, partia: Partia | undefined, dopisz: (i: number, o: Ocena) => void) {
  const trzeba = !!partia && bezOceny(partia) > 0
  const najnowsze = useRef(dopisz)
  najnowsze.current = dopisz
  useEffect(() => {
    if (!trzeba || !sf || !ksiazka) return
    let aktualne = true
    ocenBrakujace(sf, ksiazka, partia, (i, o) => { if (aktualne) najnowsze.current(i, o); return aktualne }, (i) => stronaRuchu(i) === partia.kolorGracza).catch(() => {})
    return () => { aktualne = false }
  }, [sf, ksiazka, trzeba, partia?.id]) // eslint-disable-line react-hooks/exhaustive-deps
}

export interface Ludzki { uci: string; san: string; p: number }

/** Trzy najczęstsze ruchy człowieka w pozycji wg modelu Maia-3. */
export function useLudzkie(s: Silniki, fen: string | null): Ludzki[] {
  const [wynik, setWynik] = useState<{ fen: string; ruchy: Ludzki[] } | null>(null)
  useEffect(() => {
    if (!fen || !s.botGotowy) return
    let aktualny = true
    s.bot.ruch(fen, ELO_GRACZA, ELO_GRACZA).then(({ rozklad }) => { if (aktualny) setWynik({ fen, ruchy: rozklad.slice(0, 3) }) }, () => {})
    return () => { aktualny = false }
  }, [fen, s.bot, s.botGotowy])
  return wynik && wynik.fen === fen ? wynik.ruchy : []
}

/** Strzałki w trybie nauki: najlepszy ruch (Stockfish) i najczęstszy ludzki (Maia-3). */
export function useWskazowki(s: Silniki, analizuj: ReturnType<typeof useAnaliza>, p: Pozycja | null) {
  const gra = p && odtworz(p)
  const fen = gra && !koniec(gra) ? gra.fen() : null
  const [najlepszy, setNajlepszy] = useState<{ fen: string; uci: string } | null>(null)
  useEffect(() => {
    if (!fen || !p) return
    let aktualny = true
    analizuj(p).then((l) => { if (aktualny && l[0]) setNajlepszy({ fen, uci: l[0].pv[0] }) }, () => {})
    return () => { aktualny = false }
  }, [fen]) // eslint-disable-line react-hooks/exhaustive-deps
  const ludzki = useLudzkie(s, fen)[0]
  return { najlepszy: najlepszy && najlepszy.fen === fen ? najlepszy.uci : null, ludzki: ludzki ?? null }
}
