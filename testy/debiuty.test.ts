// Każdy wariant: ruchy legalne i żaden nie jest błędem według Stockfisha.
import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { KURSY } from '../src/dane/debiuty'
import { przelacz, widoczne } from '../src/logika/kursy'
import { szansa } from '../src/logika/ocena'
import type { Linia } from '../src/logika/uci'
import { silnikNode } from './silnikNode'

const warianty = KURSY.flatMap((kurs) => kurs.warianty.map((w) => ({ kurs, w })))

describe('kursy debiutowe', () => {
  it('ruchy są legalne, zapisane poprawnie i objaśnione, a identyfikatory się nie powtarzają', () => {
    const zle: string[] = []
    for (const { w } of warianty) {
      const gra = new Chess()
      for (const [san, dlaczego] of w.ruchy) {
        if (gra.move(san).san !== san) zle.push(`${w.id}: ${san}`)
        if (dlaczego.length < 6) zle.push(`${w.id}: brak objaśnienia ${san}`)
      }
    }
    expect(zle).toEqual([])
    expect(new Set(warianty.map(({ w }) => w.id)).size).toBe(warianty.length)
    expect(new Set(KURSY.map((k) => k.id)).size).toBe(KURSY.length)
  })

  it('na liście są 3 otwarcia białymi i 4 czarnymi, a schowane da się przywrócić', () => {
    const dane = new Map<string, string>()
    const m = { getItem: (k: string) => dane.get(k) ?? null, setItem: (k: string, v: string) => void dane.set(k, v) }
    const otwarcia = (kolor: string) => widoczne(m).filter((k) => k.kolor === kolor && ['e4', 'd4', 'czarne'].includes(k.grupa)).map((k) => k.id).sort()
    expect(otwarcia('w')).toEqual(['inne-obrony', 'londyn', 'wloska'])
    expect(otwarcia('b')).toEqual(['caro', 'e5-czarne', 'gambit', 'krolewskoindyjska'])
    przelacz(m, 'hiszpanska')
    expect(otwarcia('w')).toContain('hiszpanska')
    przelacz(m, 'hiszpanska')
    expect(otwarcia('w')).not.toContain('hiszpanska')
  })

  it('żaden uczony ruch nie jest błędem, poza oznaczonymi „?”', async () => {
    // jedna analiza na pozycję; strata ruchu = różnica szans przed nim i po nim
    const pozycje = new Set<string>()
    for (const { w } of warianty) {
      const gra = new Chess()
      pozycje.add(gra.fen())
      for (const [san] of w.ruchy) { gra.move(san); pozycje.add(gra.fen()) }
    }
    const oceny = new Map<string, number>()
    const lista = [...pozycje]
    let nr = 0
    await Promise.all(Array.from({ length: 4 }, async () => {
      const sf = silnikNode()
      while (nr < lista.length) {
        const fen = lista[nr++]
        const [l] = await sf.analizuj({ start: fen, ruchy: [] }, { wezly: 200_000, warianty: 1 }) as Linia[]
        oceny.set(fen, szansa(l))
      }
      sf.zamknij()
    }))

    const slabe: string[] = []
    for (const { kurs, w } of warianty) {
      const gra = new Chess()
      for (const [i, [san]] of w.ruchy.entries()) {
        const przed = oceny.get(gra.fen())!
        gra.move(san)
        const strata = przed - (1 - oceny.get(gra.fen())!)
        // uczone: poniżej niedokładności, w oznaczonych gambitach do 0,13; odpowiedzi rywala mogą być słabe, bo pokazujemy, jak je ukarać
        const moj = (i % 2 === 0) === (kurs.kolor === 'w')
        const granica = moj ? (w.ryzyko ? 0.13 : 0.05) : 0.21
        if (w.bledy?.includes(i)) { if (strata < 0.05) slabe.push(`${w.id} ${i + 1}. ${san}: oznaczony jako błąd, a traci tylko ${strata.toFixed(3)}`) }
        else if (strata >= granica) slabe.push(`${w.id} ${i + 1}. ${san}: strata ${strata.toFixed(3)}`)
      }
    }
    expect(slabe).toEqual([])
  }, 900_000)
})
