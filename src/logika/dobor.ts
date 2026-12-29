// Dobór zadań pod motywy błędów gracza.
import { motywBledu } from './wyjasnienie'
import { wybierz, type StanZadan, type Zadanie } from './zadania'
import { brakLinii, type Blad } from './zapis'

/** ile ostatnich błędów się liczy: starsze mówią o tym, co było, a nie o tym, co jest */
export const OSTATNIE = 40
/** co ile zadań (średnio) zostaje zwykłe, żeby gracz nie wiedział z góry, czego szukać */
export const UDZIAL_BLEDOW = 0.7

export interface Slabosc { motyw: string; ile: number }

/** Motywy ostatnich błędów od najczęstszego. */
export function slabosci(bledy: Blad[]): Slabosc[] {
  const ile = new Map<string, number>()
  for (const b of bledy.slice(0, OSTATNIE)) {
    if (b.teoria || brakLinii(b)) continue
    const m = motywBledu(b)
    if (m) ile.set(m, (ile.get(m) ?? 0) + 1)
  }
  return [...ile].map(([motyw, n]) => ({ motyw, ile: n })).sort((a, b) => b.ile - a.ile)
}

/** Losuje motyw tak często, jak często gracz się na nim myli; null = tym razem zwykłe zadanie. */
export function losujMotyw(s: Slabosc[], los: () => number = Math.random): string | null {
  if (!s.length || los() >= UDZIAL_BLEDOW) return null
  let x = los() * s.reduce((a, b) => a + b.ile, 0)
  for (const { motyw, ile } of s) if ((x -= ile) < 0) return motyw
  return s[0].motyw
}

/** Niewidziane zadanie z motywem; null, gdy na tym poziomie już ich nie ma. */
export function wybierzZMotywem(lista: Zadanie[], s: StanZadan, motyw: string, los: () => number = Math.random): Zadanie | null {
  const widziane = new Set(s.widziane)
  const pula = lista.filter((z) => z[3].split(' ').includes(motyw) && !widziane.has(z[0]))
  return pula.length ? wybierz(pula, { ...s, ostatniMotyw: '' }, los) : null
}
