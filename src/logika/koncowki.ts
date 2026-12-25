// Końcówki do treningu w trybie „Nauka”. Każdą pozycję sprawdza Stockfisha test (testy/koncowki.test.ts).
import type { Chess } from 'chess.js'
import { koniec } from './szachy'

/** mat: zamatuj; awans: dorób hetmana i zostań z wygraną; utrzymaj: nie pogorsz pozycji przez RUCHY_OBRONY ruchów */
export type Cel = 'mat' | 'awans' | 'utrzymaj'
export interface Koncowka { id: string; nazwa: string; fen: string; cel: Cel; zasady: string[] }

export const RUCHY_OBRONY = 20
export const MAKS_RUCHOW = 40

const SKOCZEK = [
  'Liczy się mniej więcej po równo: wieża i pion to 6, skoczek i 3 piony też 6.',
  'Nic nie zostawiaj bez obrony. Wieża żyje z luźnych pionków i luźnego skoczka.',
  'Skoczek lubi środek i pole bronione pionkiem. Król trzyma się blisko swoich pionków.',
]

export const KONCOWKI: Koncowka[] = [
  { id: 'skoczek-1', nazwa: 'Skoczek i 3 piony na wieżę i piona', fen: '8/r4pk1/8/8/4N3/6P1/5PKP/8 w - - 0 1', cel: 'utrzymaj', zasady: SKOCZEK },
  {
    id: 'opozycja', nazwa: 'Król i pion: wygraj', fen: '8/8/4k3/8/4K3/8/4P3/8 w - - 0 1', cel: 'awans',
    zasady: ['Król idzie przed pionkiem, nie za nim.', 'Opozycja: króle naprzeciw siebie z jednym polem przerwy. Kto wtedy musi ruszyć, ten ustępuje.', 'Tu masz ruch zapasowy pionkiem: nim oddasz ruch rywalowi.'],
  },
  {
    id: 'obrona-piona', nazwa: 'Król przeciw królowi i pionowi: zremisuj', fen: '8/8/4k3/8/3KP3/8/8/8 b - - 0 1', cel: 'utrzymaj',
    zasady: ['Trzymaj króla na polu przed pionkiem.', 'Gdy musisz się cofnąć, cofaj się prosto, po tej samej linii.', 'Gdy jego król wychodzi do przodu, stań naprzeciw niego (opozycja).'],
  },
  {
    id: 'mat-hetmanem', nazwa: 'Mat hetmanem', fen: '8/8/8/4k3/8/8/8/3QK3 w - - 0 1', cel: 'mat',
    zasady: ['Hetman o skok skoczka od króla rywala spycha go na brzeg.', 'Gdy król jest na brzegu, podejdź swoim królem i dopiero matuj.', 'Przed każdym ruchem sprawdź, czy rywal ma dokąd ruszyć: inaczej pat.'],
  },
  {
    id: 'mat-wieza', nazwa: 'Mat wieżą', fen: '8/8/8/4k3/8/8/8/4K2R w - - 0 1', cel: 'mat',
    zasady: ['Wieża odcina króla rywala na coraz mniejszym kawałku planszy.', 'Swojego króla ustaw naprzeciw jego króla, wtedy szach wieżą go spycha.', 'Gdy atakuje wieżę, odsuń ją daleko po tej samej linii.'],
  },
  {
    id: 'skoczek-2', nazwa: 'Skoczek i 3 piony na wieżę i piona, drugi układ', fen: '8/6k1/7p/r7/3NP3/5PP1/6K1/8 w - - 0 1', cel: 'utrzymaj', zasady: SKOCZEK,
  },
  {
    id: 'pion-wiecej', nazwa: 'Końcówka pionkowa z pionem więcej', fen: '8/pp3k2/8/8/8/8/PPP2K2/8 w - - 0 1', cel: 'awans',
    zasady: ['Król do środka i do przodu: w końcówce to mocna figura.', 'Najpierw rusz pion, przed którym nie stoi pion rywala (tu pion c).', 'Nie śpiesz się z pionkami: każdy ruch pionka jest na zawsze.'],
  },
  {
    id: 'lucena', nazwa: 'Wieża i pion przeciw wieży: wygraj (most)', fen: '1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1', cel: 'awans',
    zasady: ['Odepchnij króla rywala wieżą o jedną linię dalej od pionka.', 'Postaw wieżę na 4. rzędzie.', 'Wyjdź królem, a gdy szachy się nie kończą, zasłoń się wieżą: to jest „most”.'],
  },
  {
    id: 'philidor', nazwa: 'Wieża przeciw wieży i pionowi: zremisuj', fen: '4k3/7R/r7/3KP3/8/8/8/8 b - - 0 1', cel: 'utrzymaj',
    zasady: ['Trzymaj wieżę na 6. rzędzie, żeby jego król nie wszedł przed pionka.', 'Gdy pionek stanie na 6. rzędzie, przenieś wieżę na 1. rząd.', 'Stamtąd szachuj króla od tyłu.'],
  },
]

export const CELE: Record<Cel, string> = {
  mat: 'Cel: daj mata.',
  awans: 'Cel: dorób hetmana i nie oddaj wygranej.',
  utrzymaj: `Cel: nie pogorsz pozycji przez ${RUCHY_OBRONY} ruchów.`,
}

export type WynikiKoncowek = Record<string, { ok: number; razem: number; ostatnio: string }>

/** Najpierw nigdy nie grane, potem te bez zaliczenia, potem najdawniej grana. */
export function wybierzKoncowke(w: WynikiKoncowek = {}): Koncowka {
  const waga = (k: Koncowka) => (!w[k.id] ? '0' : `${w[k.id].ok ? 2 : 1}${w[k.id].ostatnio}`)
  return [...KONCOWKI].sort((a, b) => waga(a).localeCompare(waga(b)))[0]
}

export const dopiszKoncowke = (w: WynikiKoncowek = {}, id: string, udana: boolean, teraz = new Date()): WynikiKoncowek => ({
  ...w, [id]: { ok: (w[id]?.ok ?? 0) + (udana ? 1 : 0), razem: (w[id]?.razem ?? 0) + 1, ostatnio: teraz.toISOString() },
})

/**
 * Czy próba się skończyła. `cp` to ocena Stockfisha po ostatnim ruchu gracza, z jego strony;
 * `awans` mówi, czy ten ruch dorobił figurę. null = gramy dalej.
 */
export function rozstrzygnij(k: Koncowka, gra: Chess, moj: 'w' | 'b', ruchow: number, cp: number, awans: boolean, startCp: number): { udana: boolean; powod: string } | null {
  const k_ = koniec(gra)
  if (k_?.powod === 'mat') return gra.turn() !== moj ? { udana: true, powod: 'Mat. Zrobione.' } : { udana: false, powod: 'Dostałeś mata.' }
  if (k_) return { udana: k.cel === 'utrzymaj', powod: `Remis: ${k_.powod}.` }
  if (k.cel === 'awans' && awans && cp >= 500) return { udana: true, powod: 'Hetman jest, wygrana pewna.' }
  if (k.cel === 'utrzymaj') {
    if (ruchow < RUCHY_OBRONY) return null
    return cp >= startCp - 100 ? { udana: true, powod: `${RUCHY_OBRONY} ruchów i pozycja utrzymana.` } : { udana: false, powod: 'Pozycja wyraźnie się pogorszyła.' }
  }
  return ruchow >= MAKS_RUCHOW ? { udana: false, powod: `Minęło ${MAKS_RUCHOW} ruchów.` } : null
}
