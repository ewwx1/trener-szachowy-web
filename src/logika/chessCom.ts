// Partie gracza z publicznego API chess.com (bez logowania i kluczy; serwer pozwala pytać wprost z przeglądarki).
import { Chess } from 'chess.js'
import { zChessCom, type Partia } from './partia'

const API = 'https://api.chess.com/pub/player/'
export const ILE_PARTII = 10
/** dalej w przeszłość nie szukamy */
const ILE_MIESIECY = 6
const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq -'

interface Strona { username: string; rating: number; result: string }
export interface GraChessCom {
  url: string
  pgn?: string
  rules: string
  time_class: string
  end_time: number
  initial_setup?: string
  white: Strona
  black: Strona
}

const POWODY: Record<string, string> = {
  checkmated: 'mat', resigned: 'poddanie', timeout: 'czas', abandoned: 'opuszczenie partii',
  stalemate: 'pat', agreed: 'zgoda obu graczy', repetition: 'trzykrotne powtórzenie', insufficient: 'brak materiału',
  '50move': 'zasada 50 ruchów', timevsinsufficient: 'czas, a rywal nie ma czym matować',
}

/** null = partia, której nie oceniamy (inny wariant, inna pozycja startowa, bullet, bez ruchów). */
export function zGry(g: GraChessCom, nick: string, tempa = ['rapid', 'blitz']): Partia | null {
  // „aborted” to partia anulowana: nie ma wyniku
  if (g.rules !== 'chess' || !g.pgn || !tempa.includes(g.time_class) || g.white.result === 'aborted') return null
  if (g.initial_setup && !g.initial_setup.startsWith(START)) return null
  const ja = [g.white, g.black].findIndex((s) => s.username.toLowerCase() === nick.toLowerCase())
  if (ja < 0) return null
  const gra = new Chess()
  try { gra.loadPgn(g.pgn) } catch { return null }
  const ruchy = gra.history({ verbose: true }).map((r) => ({ uci: r.from + r.to + (r.promotion ?? ''), san: r.san }))
  if (!ruchy.length) return null
  const rywal = ja === 0 ? g.black : g.white
  const wynik = g.white.result === 'win' ? '1-0' : g.black.result === 'win' ? '0-1' : '1/2-1/2'
  const przegrany = wynik === '1-0' ? g.black : g.white
  return {
    id: `chesscom-${g.url.split('/').slice(-2).join('-')}`,
    data: new Date(g.end_time * 1000).toISOString(),
    kolorGracza: ja === 0 ? 'w' : 'b',
    eloBota: zChessCom(rywal.rating),
    ruchy,
    chessCom: { przeciwnik: rywal.username, ranking: rywal.rating, tempo: g.time_class as 'rapid' | 'blitz', mojRanking: [g.white, g.black][ja].rating, wynik, powod: POWODY[przegrany.result] ?? przegrany.result },
  }
}

/** Najnowsze partie gracza, od najnowszej. */
export async function pobierzPartie(nick: string, pobierz: typeof fetch = fetch, tempa?: string[]): Promise<Partia[]> {
  const kto = nick.trim()
  if (!/^[A-Za-z0-9_-]{2,30}$/.test(kto)) throw new Error('Nick może mieć tylko litery, cyfry, „_” i „-”.')
  async function json<T>(adres: string): Promise<T> {
    let r: Response
    try { r = await pobierz(adres) } catch { throw new Error('Nie udało się połączyć z chess.com. Sprawdź internet.') }
    if (r.status === 404) throw new Error('chess.com nie zna takiego nicku.')
    if (r.status === 429) throw new Error('chess.com prosi o przerwę. Spróbuj za minutę.')
    if (!r.ok) throw new Error(`chess.com odpowiada błędem ${r.status}. Spróbuj później.`)
    return r.json() as Promise<T>
  }
  const { archives } = await json<{ archives: string[] }>(`${API}${kto.toLowerCase()}/games/archives`)
  const partie: Partia[] = []
  for (const miesiac of archives.slice(-ILE_MIESIECY).reverse()) {
    const { games } = await json<{ games: GraChessCom[] }>(miesiac)
    for (const g of [...games].sort((a, b) => b.end_time - a.end_time)) {
      const p = zGry(g, kto, tempa)
      if (p) partie.push(p)
      if (partie.length === ILE_PARTII) return partie
    }
  }
  return partie
}
