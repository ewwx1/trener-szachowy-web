// Zegar partii. Czasy w milisekundach. Stoi podczas oceny ruchu i decyzji po błędzie.

export interface Zegar { minuty: number; dodatek: number /* sekundy */; w: number; b: number }

export const MIN_MINUT = 1
export const MAX_MINUT = 20
export const MAX_DODATEK = 60

const wZakresie = (x: number, od: number, doo: number) => Math.min(doo, Math.max(od, Math.round(x) || od))

export function nowyZegar(minuty: number, dodatek: number): Zegar {
  const m = wZakresie(minuty, MIN_MINUT, MAX_MINUT)
  return { minuty: m, dodatek: wZakresie(dodatek, 0, MAX_DODATEK), w: m * 60_000, b: m * 60_000 }
}

export const uplyw = (z: Zegar, strona: 'w' | 'b', ms: number): Zegar => ({ ...z, [strona]: Math.max(0, z[strona] - ms) })

export const dodatekPoRuchu = (z: Zegar, strona: 'w' | 'b'): Zegar => ({ ...z, [strona]: z[strona] + z.dodatek * 1000 })

/** Cofnięty ruch oddaje dodatek, ale nie oddaje czasu zużytego na namysł. */
export const cofnijDodatek = (z: Zegar, strona: 'w' | 'b'): Zegar => ({ ...z, [strona]: Math.max(1, z[strona] - z.dodatek * 1000) })

export function napisCzasu(ms: number): string {
  if (ms < 20_000) return `0:${(Math.floor(ms / 100) / 10).toFixed(1).padStart(4, '0')}`
  const s = Math.ceil(ms / 1000)
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}
