// Które kursy są na liście: schowane wracają po przywróceniu. Postęp (karty powtórek) zostaje nietknięty.
import { KURSY, SCHOWANE, type Kurs } from '../dane/debiuty.ts'
import { czytajJson } from './postep.ts'
import type { Magazyn } from './zapis'

const KLUCZ = 'trener.kursy'
const przywrocone = (m: Magazyn) => czytajJson<string[]>(m, KLUCZ, [])

export function widoczne(m: Magazyn): Kurs[] {
  const p = new Set(przywrocone(m))
  return KURSY.filter((k) => !SCHOWANE.has(k.id) || p.has(k.id))
}

/** Przywraca schowany kurs na listę albo chowa go z powrotem. */
export function przelacz(m: Magazyn, id: string) {
  const p = przywrocone(m)
  m.setItem(KLUCZ, JSON.stringify(p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
}
