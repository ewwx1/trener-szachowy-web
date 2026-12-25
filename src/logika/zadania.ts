// Zadania taktyczne z bazy Lichess (CC0) i ranking zadań Glicko-2.
import { Chess } from 'chess.js'
import { Glicko2 } from 'glicko2'
import { czytajJson } from './postep'
import { uciRuchu, wykonaj } from './szachy'
import type { Magazyn } from './zapis'

/** [FEN przed ruchem rywala, ruchy UCI, rating, motywy] */
export type Zadanie = [string, string, number, string]

export interface Ranking { rating: number; rd: number; zmiennosc: number }
export interface StanZadan extends Ranking { rozwiazane: number; udane: number; widziane: string[]; ostatniMotyw: string; doPowtorki: Zadanie[] }

const KLUCZ = 'trener.zadania'
/** ok. 75% trafień wg krzywej Elo */
export const PONIZEJ = 190

export const nowyStan = (): StanZadan => ({ rating: 1500, rd: 350, zmiennosc: 0.06, rozwiazane: 0, udane: 0, widziane: [], ostatniMotyw: '', doPowtorki: [] })
export const wczytajZadania = (m: Magazyn): StanZadan => ({ ...nowyStan(), ...czytajJson<Partial<StanZadan>>(m, KLUCZ, {}) })
export const zapiszZadania = (m: Magazyn, s: StanZadan) => m.setItem(KLUCZ, JSON.stringify(s))

export const idZadania = (z: Zadanie) => z[0]

export function nowyRanking(s: Ranking, ratingZadania: number, udane: boolean): Ranking {
  const g = new Glicko2({ tau: 0.5, rating: 1500, rd: 350, vol: 0.06 })
  const gracz = g.makePlayer(s.rating, s.rd, s.zmiennosc)
  const zadanie = g.makePlayer(ratingZadania, 75, 0.06)
  g.updateRatings([[gracz, zadanie, udane ? 1 : 0]])
  return { rating: gracz.getRating(), rd: Math.max(60, gracz.getRd()), zmiennosc: gracz.getVol() }
}

export function poZadaniu(s: StanZadan, z: Zadanie, udane: boolean): StanZadan {
  return {
    ...s,
    ...nowyRanking(s, z[2], udane),
    rozwiazane: s.rozwiazane + 1,
    udane: s.udane + (udane ? 1 : 0),
    widziane: [...s.widziane, idZadania(z)].slice(-3000),
    ostatniMotyw: z[3].split(' ')[0],
  }
}

/** Przedział (np. 1200) najbliższy docelowej trudności spośród dostępnych. */
export function przedzial(rating: number, dostepne: number[]): number {
  const cel = rating - PONIZEJ - 50
  return dostepne.reduce((a, b) => (Math.abs(b - cel) < Math.abs(a - cel) ? b : a))
}

/** Losowe niewidziane zadanie, w miarę możliwości z innym motywem niż poprzednie. */
export function wybierz(lista: Zadanie[], s: StanZadan, los: () => number = Math.random): Zadanie {
  const widziane = new Set(s.widziane)
  const nowe = lista.filter((z) => !widziane.has(idZadania(z)))
  const pula = nowe.length ? nowe : lista
  const inne = pula.filter((z) => z[3].split(' ')[0] !== s.ostatniMotyw)
  const z = inne.length ? inne : pula
  return z[Math.floor(los() * z.length)]
}

/** Czy ruch rozwiązuje krok: zgodny z bazą albo inny mat. */
export function dobryRuch(fen: string, oczekiwany: string, uci: string): boolean {
  if (uci === oczekiwany) return true
  const gra = new Chess(fen)
  return gra.moves({ verbose: true }).some((m) => uciRuchu(m) === uci) && (wykonaj(gra, uci), gra.isCheckmate())
}

export const MOTYWY: Record<string, string> = {
  fork: 'widełki', pin: 'związanie', skewer: 'szpila', mateIn1: 'mat w 1', mateIn2: 'mat w 2', mateIn3: 'mat w 3', mate: 'mat',
  hangingPiece: 'niebroniona figura', trappedPiece: 'uwięziona figura', discoveredAttack: 'atak z odsłony',
  doubleCheck: 'podwójny szach', sacrifice: 'poświęcenie', deflection: 'odciągnięcie', attraction: 'przyciągnięcie',
  backRankMate: 'mat na ostatniej linii', promotion: 'promocja', endgame: 'końcówka', middlegame: 'gra środkowa',
  opening: 'debiut', defensiveMove: 'obrona', quietMove: 'cichy ruch', zugzwang: 'zugzwang', interference: 'przecięcie linii',
  clearance: 'uwolnienie linii', intermezzo: 'ruch pośredni', xRayAttack: 'atak rentgenowski', kingsideAttack: 'atak na króla',
}

export const nazwyMotywow = (motywy: string) => motywy.split(' ').map((m) => MOTYWY[m]).filter(Boolean)
