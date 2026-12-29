// Analiza partii po grze: oceny wszystkich ruchów (tylko Stockfish), liczby obu stron i momenty kluczowe.
import { Chess } from 'chess.js'
import type { Ksiazka } from './ksiazka'
import { NAZWY, szansa, ZATRZYMUJACE, type Etykieta, type Wynik } from './ocena'
import type { Partia } from './partia'
import { dokladnoscRuchu } from './podsumowanie'
import { ocenRuch, type Ocena } from './sedzia'
import { odtworz, WARTOSC, wykonaj } from './szachy'
import type { Silnik } from './uci'

export type Oceny = (Ocena | undefined)[]
export type Strona = 'w' | 'b'

export const stronaRuchu = (i: number): Strona => (i % 2 === 0 ? 'w' : 'b')

/** Oceny, które już są: z partii albo z wcześniejszej analizy. */
export const znaneOceny = (p: Partia): Oceny => p.ruchy.map((r, i) => r.ocena ?? p.analiza?.[i])

/** Dolicza brakujące oceny po kolei. `postep` dostaje każdą nową; false przerywa. */
export async function ocenBrakujace(s: Silnik, k: Ksiazka, p: Partia, postep: (i: number, o: Ocena) => boolean, ktore: (i: number) => boolean = () => true): Promise<void> {
  const oceny = znaneOceny(p)
  const ruchy = p.ruchy.map((r) => r.uci)
  for (let i = 0; i < ruchy.length; i++) {
    if (oceny[i] || !ktore(i)) continue
    // przeoczenie liczymy tak jak w partii: od szansy tej strony po jej poprzednim ruchu
    const o = await ocenRuch(s, k, { ruchy: ruchy.slice(0, i) }, ruchy[i], undefined, oceny[i - 2]?.eZagrany ?? null)
    oceny[i] = o
    if (!postep(i, o)) return
  }
}

export type Faza = 'debiut' | 'srodek' | 'koncowka'
export const FAZY: [Faza, string][] = [['debiut', 'Debiut'], ['srodek', 'Gra środkowa'], ['koncowka', 'Końcówka']]

/** Faza, w której zagrano każdy ruch: debiut to pierwsze 10 posunięć, końcówka od 13 punktów figur na planszy. */
export function fazy(ruchy: string[]): Faza[] {
  const gra = new Chess()
  let koncowka = false
  return ruchy.map((u, i) => {
    const figury = gra.board().flat().reduce((s, f) => s + (f && f.type !== 'p' && f.type !== 'k' ? WARTOSC[f.type] : 0), 0)
    koncowka ||= figury <= 13
    wykonaj(gra, u)
    return koncowka ? 'koncowka' : i < 20 ? 'debiut' : 'srodek'
  })
}

export interface Bilans {
  liczby: Partial<Record<Etykieta, number>>
  dokladnosc: number | null
  fazy: Partial<Record<Faza, number>>
}

const srednia = (x: number[]) => (x.length ? x.reduce((a, b) => a + b, 0) / x.length : null)

/** `cofniete`: błędy tej strony cofnięte w trakcie gry; wchodzą do dokładności, nie do liczby ruchów. */
export function bilans(oceny: Oceny, f: Faza[], strona: Strona, cofniete: { od: number; strata: number }[] = []): Bilans {
  const moje = oceny.flatMap((o, i) => (o && stronaRuchu(i) === strona ? [{ o, faza: f[i] }] : []))
  const liczby: Bilans['liczby'] = {}
  for (const { o } of moje) liczby[o.etykieta] = (liczby[o.etykieta] ?? 0) + 1
  const wFazach: Bilans['fazy'] = {}
  const straty = [...moje.map((m) => ({ strata: m.o.strata, faza: m.faza })), ...cofniete.map((c) => ({ strata: c.strata, faza: f[Math.min(c.od, f.length - 1)] }))]
  for (const [faza] of FAZY) {
    const x = srednia(straty.filter((m) => m.faza === faza).map((m) => dokladnoscRuchu(m.strata)))
    if (x !== null) wFazach[faza] = x
  }
  return { liczby, dokladnosc: srednia(straty.map((m) => dokladnoscRuchu(m.strata))), fazy: wFazach }
}

const KLUCZOWE: readonly Etykieta[] = ['genialny', 'swietny', ...ZATRZYMUJACE]

/** Numery ruchów (od 0), przy których warto się zatrzymać: koniec teorii, świetne ruchy i błędy. */
export function kluczowe(oceny: Oceny, strona?: Strona): number[] {
  const ksiazka = oceny.findLastIndex((o) => o?.etykieta === 'ksiazkowy')
  return oceny.flatMap((o, i) => (i === ksiazka || (o && KLUCZOWE.includes(o.etykieta) && (!strona || stronaRuchu(i) === strona)) ? [i] : []))
}

/** Szansa białych po każdym półruchu (z początkową pozycją na początku), do wykresu. */
export const wykres = (oceny: Oceny): (number | null)[] => [szansa({ cp: 20 }), ...oceny.map((o) => (o ? szansa(o.dlaBialych) : null))]

export const napisWyniku = (w: Wynik) =>
  w.mate !== undefined ? `${w.mate < 0 ? '−' : ''}M${Math.abs(w.mate)}` : `${w.cp > 0 ? '+' : w.cp < 0 ? '−' : ''}${(Math.abs(w.cp) / 100).toFixed(2)}`

/** Linia silnika zapisana po ludzku, z numerami ruchów. */
export function liniaSan(fen: string, pv: string[], ile = 8): string {
  const gra = new Chess(fen)
  return pv.slice(0, ile).map((u, i) => {
    const nr = gra.moveNumber()
    const czarne = gra.turn() === 'b'
    const san = wykonaj(gra, u).san
    return czarne ? (i ? san : `${nr}...${san}`) : `${nr}.${san}`
  }).join(' ')
}

export const odmiana = (n: number, jeden: string, kilka: string, wiele: string) =>
  `${n} ${n === 1 ? jeden : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? kilka : wiele}`

/** Jedno zdanie o przebiegu partii, wyłącznie z policzonych liczb. */
export function zdanieOPartii(oceny: Oceny, ja: Strona, wynik: string | null, cofniete = 0): string {
  const gdzie = oceny.flatMap((o, i) => (o && stronaRuchu(i) === ja ? [{ o, i }] : []))
  if (!gdzie.length) return 'Zagraj kilka ruchów, a opiszę tę partię.'
  const grube = gdzie.filter((x) => x.o.etykieta === 'grubyBlad' || x.o.etykieta === 'przeoczenie').length
  const poczatek = wynik === null ? 'Partia trwa.' : wynik === '1/2-1/2' ? 'Remis.' : (wynik === '1-0') === (ja === 'w') ? 'Wygrana.' : 'Przegrana.'
  const najgorszy = gdzie.reduce((a, b) => (b.o.strata > a.o.strata ? b : a))
  if (najgorszy.o.strata < 0.1 && cofniete) return `${poczatek} W ruchach, które zostały, nie ma błędu, ale ${odmiana(cofniete, 'słaby ruch cofnąłeś', 'słabe ruchy cofnąłeś', 'słabych ruchów cofnąłeś')}.`
  if (najgorszy.o.strata < 0.1) return `${poczatek} Grałeś równo: żadnego błędu ani grubego błędu.`
  const nr = `${Math.floor(najgorszy.i / 2) + 1}${najgorszy.i % 2 ? '...' : '.'}`
  return `${poczatek} ${grube ? `${odmiana(grube, 'duży błąd', 'duże błędy', 'dużych błędów')}. ` : ''}Najwięcej kosztował ruch ${nr}, ${NAZWY[najgorszy.o.etykieta].toLowerCase()}.`
}

/** Pozycja po `od` ruchach partii i `k` ruchach bocznego wariantu. */
export interface Miejsce { od: number; wariant: string[]; k: number }

export const ruchyDo = (partia: string[], m: Miejsce) => [...partia.slice(0, m.od), ...m.wariant.slice(0, m.k)]

export function wstecz(m: Miejsce): Miejsce {
  // z wariantu cofamy się po ruchu i zostawiamy go, żeby strzałka w prawo mogła do niego wrócić
  if (m.k > 0) return { ...m, k: m.k - 1 }
  return { od: Math.max(0, m.od - 1), wariant: [], k: 0 }
}

export function dalej(partia: string[], m: Miejsce): Miejsce {
  if (m.wariant.length) return { ...m, k: Math.min(m.wariant.length, m.k + 1) }
  return { ...m, od: Math.min(partia.length, m.od + 1) }
}

/** Ruch zagrany na planszy: zgodny z partią albo wariantem idzie ich śladem, inny otwiera nową gałąź. */
export function zagraj(partia: string[], m: Miejsce, uci: string): Miejsce {
  if (!m.k && m.wariant[0] !== uci && partia[m.od] === uci) return { od: m.od + 1, wariant: [], k: 0 }
  if (m.wariant[m.k] === uci) return { ...m, k: m.k + 1 }
  return { od: m.od, wariant: [...m.wariant.slice(0, m.k), uci], k: m.k + 1 }
}

export const mozliweRuchy = (ruchy: string[]) => odtworz({ ruchy }).moves().length
