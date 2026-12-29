import type { Wynik } from './ocena'
import type { Pozycja } from './szachy'

export type Linia = Wynik & { pv: string[] }

export interface Opcje {
  wezly: number
  warianty: number
  tylko?: string
  /** górny limit czasu, stosowany tylko gdy silnik ma limitCzasu */
  maxMs?: number
}

export interface Silnik {
  /** Linie od najlepszej. Oceny z perspektywy strony na ruchu. */
  analizuj(p: Pozycja, o: Opcje): Promise<Linia[]>
  /** Kończy trwające liczenie i skraca czekające: ich wynik nie jest już potrzebny. */
  przerwij(): void
}

export interface Kanal {
  wyslij(linia: string): void
  nasluchuj(f: (linia: string) => void): void
}

/** null dla linii bez dokładnej oceny (w tym lowerbound/upperbound). */
export function czytajInfo(linia: string): { nr: number; linia: Linia } | null {
  const m = /^info .*?\bdepth \d+ .*?(?:\bmultipv (\d+) )?score (cp|mate) (-?\d+) (?!lowerbound|upperbound).*?\bpv (.+)$/.exec(linia)
  if (!m) return null
  const wynik: Wynik = m[2] === 'cp' ? { cp: Number(m[3]) } : { mate: Number(m[3]) }
  return { nr: Number(m[1] ?? 1), linia: { ...wynik, pv: m[4].trim().split(' ') } }
}

/**
 * @param limitCzasu w aplikacji: gdy komputer jest zajęty (np. grą), ocena będzie płytsza, ale na czas.
 *   W testach wyłączony, żeby ocena zależała tylko od liczby węzłów.
 */
export function silnikUci(kanal: Kanal, limitCzasu = false): Silnik {
  let odbiorca: (l: string) => void = () => {}
  kanal.nasluchuj((l) => odbiorca(l))

  const czekaj = (polecenia: string[], koniec: string, naLinie?: (l: string) => void, ile = limitCzasu ? 30_000 : 180_000) =>
    new Promise<void>((ok, zle) => {
      const limit = setTimeout(() => zle(new Error('Stockfish nie odpowiada')), ile)
      odbiorca = (l) => {
        naLinie?.(l)
        if (l.startsWith(koniec)) { clearTimeout(limit); ok() }
      }
      polecenia.forEach((p) => kanal.wyslij(p))
    })

  // pierwsza odpowiedź przychodzi dopiero po pobraniu silnika, a na wolnym łączu to trwa
  let kolejka: Promise<unknown> = czekaj(['uci'], 'uciok', undefined, 600_000).catch(() => {})
  let nr = 0
  let nieaktualneDo = 0 // zadania o numerze <= tej wartości są przerwane

  return {
    analizuj(p, o) {
      const moj = ++nr
      const zadanie = kolejka.then(async () => {
        const stare = () => moj <= nieaktualneDo
        // czysta tablica haszująca: ta sama pozycja daje zawsze tę samą ocenę
        await czekaj(['ucinewgame', `setoption name MultiPV value ${o.warianty}`, 'isready'], 'readyok')
        const linie: Linia[] = []
        const baza = p.start ? `fen ${p.start}` : 'startpos'
        const ruchy = p.ruchy.length ? ` moves ${p.ruchy.join(' ')}` : ''
        await czekaj(
          [`position ${baza}${ruchy}`, `go nodes ${stare() ? 2000 : o.wezly}${limitCzasu && o.maxMs ? ` movetime ${o.maxMs}` : ''}${o.tylko ? ` searchmoves ${o.tylko}` : ''}`],
          'bestmove',
          (l) => { const i = czytajInfo(l); if (i) linie[i.nr - 1] = i.linia },
        )
        return linie.filter(Boolean)
      })
      kolejka = zadanie.catch(() => {})
      return zadanie
    },
    przerwij() {
      nieaktualneDo = nr
      if (nr) kanal.wyslij('stop')
    },
  }
}
