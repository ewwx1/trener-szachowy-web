// Ustawienia aplikacji zapisane w przeglądarce.
import { czytajJson } from './postep'
import type { Magazyn } from './zapis'

export type TempoBota = 'szybko' | 'normalnie' | 'ludzko'
export type KolorPlanszy = 'zielona' | 'brazowa' | 'niebieska' | 'fioletowa' | 'szara'

export type Motyw = 'ciemny' | 'jasny' | 'granat' | 'drewno'
export const MOTYWY: [Motyw, string][] = [['ciemny', 'Ciemny'], ['jasny', 'Jasny'], ['granat', 'Granat'], ['drewno', 'Drewno']]

export interface Opcje {
  /** wygląd całej strony */
  motyw: Motyw
  dzwieki: boolean
  glosnosc: number // 0..100
  premove: boolean
  /** po błędzie partia z botem czeka na decyzję */
  zatrzymuj: boolean
  tempoBota: TempoBota
  /** prognoza Elo widoczna w trakcie partii */
  licznikElo: boolean
  /** promocja od razu na hetmana, bez pytania */
  hetman: boolean
  plansza: KolorPlanszy
  legalne: boolean
  wspolrzedne: boolean
  animacje: boolean
}

export const DOMYSLNE: Opcje = {
  dzwieki: true, glosnosc: 70, premove: true, zatrzymuj: true, licznikElo: true, tempoBota: 'normalnie', hetman: false, plansza: 'zielona', motyw: 'ciemny', legalne: true, wspolrzedne: true, animacje: true,
}

export const PLANSZE: Record<KolorPlanszy, { jasne: string; ciemne: string }> = {
  zielona: { jasne: '#ebecd0', ciemne: '#739552' },
  brazowa: { jasne: '#f0d9b5', ciemne: '#b08462' },
  niebieska: { jasne: '#e6edf3', ciemne: '#6f93b3' },
  fioletowa: { jasne: '#efeaf6', ciemne: '#8b73b0' },
  szara: { jasne: '#dcdcda', ciemne: '#8a8a86' },
}

const KLUCZ = 'trener.opcje'

export function wczytajOpcje(m: Magazyn): Opcje {
  const z = czytajJson<Partial<Opcje>>(m, KLUCZ, {})
  const o = { ...DOMYSLNE }
  // bierzemy tylko znane pola o właściwym typie
  for (const k of Object.keys(DOMYSLNE) as (keyof Opcje)[]) if (typeof z[k] === typeof DOMYSLNE[k]) Object.assign(o, { [k]: z[k] })
  if (!(o.plansza in PLANSZE)) o.plansza = DOMYSLNE.plansza
  if (!MOTYWY.some(([m]) => m === o.motyw)) o.motyw = DOMYSLNE.motyw
  return o
}

export const zapiszOpcje = (m: Magazyn, o: Opcje) => m.setItem(KLUCZ, JSON.stringify(o))
