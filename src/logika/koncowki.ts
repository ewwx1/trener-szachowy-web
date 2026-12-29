// Końcówki do treningu w trybie „Nauka”. Każdą pozycję sprawdza Stockfisha test (testy/koncowki.test.ts).
import type { Chess } from 'chess.js'
import { koniec } from './szachy'

/** mat: zamatuj; awans: dorób hetmana i zostań z wygraną; utrzymaj: nie pogorsz pozycji przez RUCHY_OBRONY ruchów */
export type Cel = 'mat' | 'awans' | 'utrzymaj'
export type Grupa = 'wygrana' | 'remis' | 'rozwiniete'
export interface Koncowka { id: string; nazwa: string; fen: string; cel: Cel; grupa: Grupa; zasady: string[] }

export const GRUPY: [Grupa, string][] = [['wygrana', 'Na wygraną'], ['remis', 'Na remis'], ['rozwiniete', 'Rozwinięte']]

export const RUCHY_OBRONY = 20
export const MAKS_RUCHOW = 60

const SKOCZEK = [
  'Liczy się mniej więcej po równo: wieża i pion to 6, skoczek i 3 piony też 6.',
  'Nic nie zostawiaj bez obrony. Wieża żyje z luźnych pionków i luźnego skoczka.',
  'Skoczek lubi środek i pole bronione pionkiem. Król trzyma się blisko swoich pionków.',
]

export const KONCOWKI: Koncowka[] = [
  { id: 'skoczek-1', nazwa: 'Skoczek i 3 piony na wieżę i piona', fen: '8/r4pk1/8/8/4N3/6P1/5PKP/8 w - - 0 1', cel: 'utrzymaj', grupa: 'rozwiniete', zasady: SKOCZEK },
  {
    id: 'opozycja', nazwa: 'Król i pion: wygraj', fen: '8/8/4k3/8/4K3/8/4P3/8 w - - 0 1', cel: 'awans',
    grupa: 'wygrana', zasady: ['Król idzie przed pionkiem, nie za nim.', 'Opozycja: króle naprzeciw siebie z jednym polem przerwy. Kto wtedy musi ruszyć, ten ustępuje.', 'Tu masz ruch zapasowy pionkiem: nim oddasz ruch rywalowi.'],
  },
  {
    id: 'obrona-piona', nazwa: 'Król przeciw królowi i pionowi: zremisuj', fen: '8/8/4k3/8/3KP3/8/8/8 b - - 0 1', cel: 'utrzymaj',
    grupa: 'remis', zasady: ['Trzymaj króla na polu przed pionkiem.', 'Gdy musisz się cofnąć, cofaj się prosto, po tej samej linii.', 'Gdy jego król wychodzi do przodu, stań naprzeciw niego (opozycja).'],
  },
  {
    id: 'mat-hetmanem', nazwa: 'Mat hetmanem', fen: '8/8/8/4k3/8/8/8/3QK3 w - - 0 1', cel: 'mat',
    grupa: 'wygrana', zasady: ['Hetman o skok skoczka od króla rywala spycha go na brzeg.', 'Gdy król jest na brzegu, podejdź swoim królem i dopiero matuj.', 'Przed każdym ruchem sprawdź, czy rywal ma dokąd ruszyć: inaczej pat.'],
  },
  {
    id: 'mat-wieza', nazwa: 'Mat wieżą', fen: '8/8/8/4k3/8/8/8/4K2R w - - 0 1', cel: 'mat',
    grupa: 'wygrana', zasady: ['Wieża odcina króla rywala na coraz mniejszym kawałku planszy.', 'Swojego króla ustaw naprzeciw jego króla, wtedy szach wieżą go spycha.', 'Gdy atakuje wieżę, odsuń ją daleko po tej samej linii.'],
  },
  {
    id: 'skoczek-2', nazwa: 'Skoczek i 3 piony na wieżę i piona, drugi układ', fen: '8/6k1/7p/r7/3NP3/5PP1/6K1/8 w - - 0 1', cel: 'utrzymaj', grupa: 'rozwiniete', zasady: SKOCZEK,
  },
  {
    id: 'pion-wiecej', nazwa: 'Końcówka pionkowa z pionem więcej', fen: '8/pp3k2/8/8/8/8/PPP2K2/8 w - - 0 1', cel: 'awans',
    grupa: 'wygrana', zasady: ['Król do środka i do przodu: w końcówce to mocna figura.', 'Najpierw rusz pion, przed którym nie stoi pion rywala (tu pion c).', 'Nie śpiesz się z pionkami: każdy ruch pionka jest na zawsze.'],
  },
  {
    id: 'lucena', nazwa: 'Wieża i pion przeciw wieży: wygraj (most)', fen: '1K1k4/1P6/8/8/8/8/r7/2R5 w - - 0 1', cel: 'awans',
    grupa: 'wygrana', zasady: ['Odepchnij króla rywala wieżą o jedną linię dalej od pionka.', 'Postaw wieżę na 4. rzędzie.', 'Wyjdź królem, a gdy szachy się nie kończą, zasłoń się wieżą: to jest „most”.'],
  },
  {
    id: 'philidor', nazwa: 'Wieża przeciw wieży i pionowi: zremisuj', fen: '4k3/7R/r7/3KP3/8/8/8/8 b - - 0 1', cel: 'utrzymaj',
    grupa: 'remis', zasady: ['Trzymaj wieżę na 6. rzędzie, żeby jego król nie wszedł przed pionka.', 'Gdy pionek stanie na 6. rzędzie, przenieś wieżę na 1. rząd.', 'Stamtąd szachuj króla od tyłu.'],
  },
  {
    id: 'mat-dwie-wieze', nazwa: 'Mat dwiema wieżami', fen: '8/8/8/4k3/8/8/8/R3K2R w - - 0 1', cel: 'mat', grupa: 'wygrana',
    zasady: ['Wieże matują schodkami: jedna trzyma linię, druga szachuje na następnej.', 'Gdy król podchodzi do wieży, przenieś ją na drugi koniec planszy.', 'Swój król nie jest do tego potrzebny.'],
  },
  {
    id: 'kwadrat', nazwa: 'Wolny pion: reguła kwadratu', fen: '8/8/8/8/P4k2/8/8/K7 w - - 0 1', cel: 'awans', grupa: 'wygrana',
    zasady: ['Narysuj w głowie kwadrat od pionka do pola przemiany.', 'Jeśli król rywala nie może do niego wejść, pionek dojdzie sam.', 'Wtedy nie trać ruchów na króla: pchaj pionka.'],
  },
  {
    id: 'skrajny-pion', nazwa: 'Skrajny pion: broń rogu', fen: '6k1/8/8/6KP/8/8/8/8 b - - 0 1', cel: 'utrzymaj', grupa: 'remis',
    zasady: ['Biegnij królem do rogu, w którym pionek się przemienia.', 'Nie wychodź stamtąd bez potrzeby.', 'Z rogu nie da się Cię wyrzucić: kończy się patem.'],
  },
  {
    id: 'zly-goniec', nazwa: 'Zły goniec i skrajny pion', fen: '6k1/8/8/7P/8/5B2/5K2/8 b - - 0 1', cel: 'utrzymaj', grupa: 'remis',
    zasady: ['Goniec chodzi po innym kolorze niż pole przemiany, więc nie wygoni Cię z rogu.', 'Ustaw króla w rogu h8 lub tuż obok.', 'Materiał rywala wygląda groźnie, a to remis.'],
  },
  {
    id: 'wiezowa-rowna', nazwa: 'Wieżówka, po 3 piony', fen: '8/5pk1/6p1/7p/7P/6P1/r4PK1/4R3 w - - 0 1', cel: 'utrzymaj', grupa: 'rozwiniete',
    zasady: ['Wieża ma być aktywna, nie przywiązana do obrony.', 'Nie zostawiaj pionów bez obrony.', 'Król bliżej środka, gdy nie grożą mu szachy.'],
  },
  {
    id: 'wiezowa-plus', nazwa: 'Wieżówka z pionem więcej', fen: '8/5pk1/6p1/8/PP6/6P1/r4PK1/3R4 w - - 0 1', cel: 'awans', grupa: 'rozwiniete',
    zasady: ['Wieża najlepiej stoi za wolnym pionkiem.', 'Pchaj pionka dopiero, gdy jest broniony.', 'Król też ma pracę: podejdź nim, żeby zasłonić przed szachami.'],
  },
  {
    id: 'skoczek-plus', nazwa: 'Skoczki i pion więcej', fen: '8/5kp1/2n4p/8/P7/4N2P/5PPK/8 w - - 0 1', cel: 'awans', grupa: 'rozwiniete',
    zasady: ['Wolny pionek na skrzydle odciąga figury rywala od reszty planszy.', 'Króla prowadź do środka.', 'Wymiana skoczków zwykle Ci pomaga, wymiana pionów jemu.'],
  },
  {
    id: 'goniec-skoczek', nazwa: 'Goniec przeciw skoczkowi', fen: '8/5kp1/4n2p/8/8/4B2P/5PP1/6K1 w - - 0 1', cel: 'utrzymaj', grupa: 'rozwiniete',
    zasady: ['Goniec lubi otwartą planszę i dalekie przekątne.', 'Skoczkowi nie dawaj mocnego pola, z którego nie da się go wygonić.', 'Król idzie do środka.'],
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
