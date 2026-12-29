import { ZATRZYMUJACE, type Etykieta } from './ocena'
import { pozycja, type Partia } from './partia'
import { doPowtorki, karty, zapiszWynik } from './powtorki'
import { DLUGOSC_LINII, type Ocena } from './sedzia'
import { epd, koniec, odtworz } from './szachy'
import type { RuchTeorii } from './teoria'
import type { Silnik } from './uci'

export interface Blad {
  id: string
  partiaId: string
  data: string
  fen: string // pozycja przed błędem
  uci: string
  san: string
  najlepszyRuch: string
  kara: string | null
  etykieta: Etykieta
  strata: number
  /** linie silnika do wyjaśnienia i rozpoznania motywu; starsze błędy dostają je później */
  linia?: string[]
  liniaKary?: string[]
  /** zejście z teorii debiutu: szukamy ruchu z teorii, a nie dowolnego dobrego */
  teoria?: { debiut: string; ruchy: RuchTeorii[] }
}

export type Magazyn = Pick<Storage, 'getItem' | 'setItem'>

const PARTIE = 'trener.partie'
const BLEDY = 'trener.bledy'
// partie chess_v2 osobno: analiza, poziom, błędy i debiuty czytają tylko zwykłe partie
const PARTIE_V2 = 'trener.partie.v2b'

function czytaj<T>(m: Magazyn, klucz: string): T[] {
  try {
    const x = JSON.parse(m.getItem(klucz) ?? '[]')
    return Array.isArray(x) ? x : []
  } catch {
    return []
  }
}

export const wczytajPartie = (m: Magazyn) => czytaj<Partia>(m, PARTIE)
export const wczytajBledy = (m: Magazyn) => czytaj<Blad>(m, BLEDY)

/**
 * Przeglądarka daje stronie ok. 5 MB. Gdy zabraknie miejsca, najstarsze partie tracą szczegóły ocen
 * (analiza policzy je od nowa), ale ruchy, wynik i Elo zostają.
 */
function zapiszListe(m: Magazyn, lista: Partia[]) {
  let x = lista
  for (let ile = lista.length; ; ile = Math.floor(ile * 0.7)) {
    try { return m.setItem(PARTIE, JSON.stringify(x)) } catch (e) {
      if (ile <= 1) throw e
      const pelne = Math.floor(ile * 0.7)
      x = lista.map((p, i) => (i < pelne ? p : { ...p, analiza: undefined, ruchy: p.ruchy.map(({ uci, san }) => ({ uci, san })) }))
    }
  }
}

export const wczytajPartieV2 = (m: Magazyn) => czytaj<Partia>(m, PARTIE_V2)

export function zapiszPartie(m: Magazyn, p: Partia) {
  if (p.wariant) return m.setItem(PARTIE_V2, JSON.stringify([p, ...wczytajPartieV2(m).filter((x) => x.id !== p.id)].slice(0, 10)))
  zapiszListe(m, [p, ...wczytajPartie(m).filter((x) => x.id !== p.id)])
}

/** Dokłada starsze partie (np. z chess.com) w miejsce wynikające z daty. Znanych nie rusza. Zwraca liczbę dodanych. */
export function dodajPartie(m: Magazyn, nowe: Partia[]): number {
  const lista = wczytajPartie(m)
  let dodane = 0, uzupelnione = 0
  for (const n of nowe) {
    const znana = lista.findIndex((x) => x.id === n.id)
    if (znana >= 0) {
      // partie pobrane starszą wersją nie mają tempa i Twojego rankingu
      if (n.chessCom && !lista[znana].chessCom?.tempo) { lista[znana] = { ...lista[znana], chessCom: n.chessCom }; uzupelnione++ }
      continue
    }
    const i = lista.findIndex((x) => x.data < n.data)
    lista.splice(i < 0 ? lista.length : i, 0, n)
    dodane++
  }
  if (dodane || uzupelnione) zapiszListe(m, lista)
  return dodane
}

export function usunPartie(m: Magazyn, id: string) {
  m.setItem(PARTIE_V2, JSON.stringify(wczytajPartieV2(m).filter((x) => x.id !== id)))
  zapiszListe(m, wczytajPartie(m).filter((x) => x.id !== id))
}

/** Dopisuje dane do zapisanej partii bez zmiany kolejności listy. */
export function uzupelnijPartie(m: Magazyn, id: string, dane: Partial<Partia>) {
  zapiszListe(m, wczytajPartie(m).map((x) => (x.id === id ? { ...x, ...dane } : x)))
}

/**
 * Błąd zostaje na liście do powtórki, także gdy ruch został cofnięty. Jedna pozycja to jedna karta:
 * kolejne nieudane próby w tej samej partii nic nie dodają, a powtórzenie w innej partii przywraca kartę od razu.
 */
export function zapiszBlad(m: Magazyn, b: Blad) {
  const lista = wczytajBledy(m)
  const znany = lista.find((x) => epd(x.fen) === epd(b.fen))
  if (znany) {
    if (znany.partiaId !== b.partiaId) {
      zapiszWynik(m, znany.id, false)
      zapiszBledy(m, lista.map((x) => (x === znany ? { ...x, partiaId: b.partiaId } : x)))
    }
    return
  }
  zapiszBledy(m, [b, ...lista])
}

/** Zapisuje ruch nr `i` partii jako błąd, jeśli ocena na to zasługuje. */
export function zapiszBladPartii(m: Magazyn, p: Partia, i: number, o: Ocena) {
  if (!ZATRZYMUJACE.includes(o.etykieta)) return
  zapiszBlad(m, {
    id: crypto.randomUUID(), partiaId: p.id, data: p.chessCom ? p.data : new Date().toISOString(), fen: odtworz(pozycja(p, i)).fen(), uci: p.ruchy[i].uci, san: p.ruchy[i].san,
    najlepszyRuch: o.najlepszyRuch, kara: o.kara, etykieta: o.etykieta, strata: o.strata, linia: o.linia, liniaKary: o.liniaKary,
  })
}

/** Ocena ruchu gracza policzona po partii bez podpowiedzi: trafia do zapisanej partii i do błędów. */
export function dopiszOcene(m: Magazyn, p: Partia, i: number, ocena: Ocena) {
  const zapisana = wczytajPartie(m).find((x) => x.id === p.id)
  if (zapisana) uzupelnijPartie(m, p.id, { ruchy: zapisana.ruchy.map((r, j) => (j === i ? { ...r, ocena } : r)) })
  zapiszBladPartii(m, p, i, ocena)
}

const maWyjasnienie = (b: Blad) => !b.teoria && ZATRZYMUJACE.includes(b.etykieta)
export const brakLinii = (b: Blad) => maWyjasnienie(b) && !b.linia

/** Dolicza linie silnika błędowi zapisanemu przez starszą wersję aplikacji. */
export async function uzupelnijLinie(sf: Silnik, m: Magazyn, b: Blad): Promise<Blad> {
  const opcje = { wezly: 400_000, warianty: 1, maxMs: 900 }
  const [l] = await sf.analizuj({ start: b.fen, ruchy: [] }, { ...opcje, tylko: b.najlepszyRuch })
  const po = { start: b.fen, ruchy: [b.uci] }
  const [k] = koniec(odtworz(po)) ? [] : await sf.analizuj(po, opcje)
  const linie = { linia: (l?.pv ?? [b.najlepszyRuch]).slice(0, DLUGOSC_LINII), liniaKary: (k?.pv ?? []).slice(0, DLUGOSC_LINII) }
  zapiszBledy(m, wczytajBledy(m).map((x) => (x.id === b.id ? { ...x, ...linie } : x)))
  return { ...b, ...linie }
}

export const zapiszBledy = (m: Magazyn, lista: Blad[]) => m.setItem(BLEDY, JSON.stringify(lista))

/** Najpierw nigdy nie poprawiane, potem zaległe powtórki. */
export function kolejka(m: Magazyn): Blad[] {
  const k = karty(m)
  const bledy = wczytajBledy(m)
  return [...bledy.filter((b) => !k[b.id]), ...bledy.filter((b) => doPowtorki(k[b.id]))]
}

/** Puzzle są zawsze, gdy są jakieś błędy: bez zaległych wracają wszystkie, od najbliższego terminu. */
export function doCwiczen(m: Magazyn): Blad[] {
  const zalegle = kolejka(m)
  if (zalegle.length) return zalegle
  const k = karty(m)
  return wczytajBledy(m).sort((a, b) => k[a.id].due.getTime() - k[b.id].due.getTime())
}

export const usunBlad = (m: Magazyn, id: string) => zapiszBledy(m, wczytajBledy(m).filter((b) => b.id !== id))
