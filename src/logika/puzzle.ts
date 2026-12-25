// Mini puzzle z błędu: od pozycji sprzed błędu kilka kolejnych ruchów, każdy oceniany przez Stockfisha.
import { szansa, ZATRZYMUJACE, type Wynik } from './ocena'
import type { Ocena } from './sedzia'
import { koniec, odtworz, type Pozycja } from './szachy'
import type { Linia } from './uci'

/** tyle ruchów gracza ma puzzle; mniej tylko, gdy partia się wcześniej kończy */
export const RUCHY_PUZZLA = 5

/** Zalicza się każdy ruch prawie tak dobry jak najlepszy, więc nie trzeba zgadywać tego jednego. */
export const zaliczony = (o: Pick<Ocena, 'etykieta' | 'strata'>) => !ZATRZYMUJACE.includes(o.etykieta) && o.strata < 0.05

/**
 * Czy nie ma tu czego szukać: trzy ruchy są prawie równie dobre. Bliski mat gramy do końca,
 * a jedyny legalny ruch albo para dobrych ruchów to nadal konkretna gra.
 */
export function jestSpokojna(linie: Linia[]): boolean {
  if (linie.length < 3 || (linie[0].mate !== undefined && linie[0].mate > 0)) return false
  return szansa(linie[0]) - szansa(linie[2]) < 0.05
}

/** tyle spokojnych par ruchów najwyżej przewijamy w poszukiwaniu następnego ważnego miejsca */
const PRZEWIJANIE = 3

/**
 * Ruchy, które padają same po ruchu gracza: odpowiedź rywala, a potem spokojne pary ruchów silnika
 * aż do miejsca, gdzie znów trzeba coś znaleźć. null = w pobliżu takiego miejsca nie ma, puzzle się kończy.
 */
export async function ciagDalszy(fen: string, linia: string[], odpowiedz: string, analizuj: (p: Pozycja) => Promise<Linia[]>): Promise<string[] | null> {
  const same = [odpowiedz]
  for (let i = 0; ; i++) {
    const p = { start: fen, ruchy: [...linia, ...same] }
    if (koniec(odtworz(p))) return same
    const linie = await analizuj(p)
    if (!jestSpokojna(linie)) return same
    if (i === PRZEWIJANIE || linie[0].pv.length < 2) return null
    same.push(linie[0].pv[0], linie[0].pv[1])
  }
}

export const koniecPuzzla = (zagrane: number, koniecPartii: boolean) => koniecPartii || zagrane >= RUCHY_PUZZLA

/** Ocena pozycji dla gracza w pionach, np. "+3,2" albo "mat w 2". */
export function przewaga(dlaBialych: Wynik, kolor: 'w' | 'b'): string {
  const z = kolor === 'w' ? 1 : -1
  if (dlaBialych.mate !== undefined) return dlaBialych.mate * z > 0 ? `mat w ${Math.abs(dlaBialych.mate)}` : `rywal matuje w ${Math.abs(dlaBialych.mate)}`
  const v = (dlaBialych.cp * z) / 100
  return (v > 0 ? '+' : '') + v.toFixed(1).replace('.', ',')
}
