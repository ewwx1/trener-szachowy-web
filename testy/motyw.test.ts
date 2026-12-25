import { readFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { describe, expect, it } from 'vitest'
import { motywLinii } from '../src/logika/motyw'
import { wykonaj } from '../src/logika/szachy'
import type { Zadanie } from '../src/logika/zadania'

const zadania = [800, 1000, 1200, 1400].flatMap((k) => (JSON.parse(readFileSync(`public/zadania/${k}.json`, 'utf8')) as Zadanie[]).slice(0, 700))
const wynik = zadania.map(([fen, ruchy, , motywy]) => {
  const gra = new Chess(fen)
  const [pierwszy, ...pv] = ruchy.split(' ')
  wykonaj(gra, pierwszy)
  return { m: motywLinii(gra.fen(), pv), motywy: motywy.split(' '), fen: gra.fen(), pv }
})

describe('motyw linii na zadaniach Lichess', () => {
  for (const [klucz, celnosc] of Object.entries({ mateIn1: 0.99, mateIn2: 0.99, mateIn3: 0.95, backRankMate: 0.9, fork: 0.85, skewer: 0.8, discoveredAttack: 0.8, pin: 0.9, hangingPiece: 0.5, promotion: 0.9 })) {
    it(klucz, () => {
      const nasze = wynik.filter((w) => w.m?.klucz === klucz)
      const trafne = nasze.filter((w) => w.motywy.includes(klucz)).length
      const ich = wynik.filter((w) => w.motywy.includes(klucz)).length
      console.log(`${klucz}: wskazane ${nasze.length}, zgodne ${trafne} (${Math.round((100 * trafne) / nasze.length)}%), w bazie ${ich}`)
      const zle = nasze.find((w) => !w.motywy.includes(klucz))
      if (zle) console.log('  np. ', zle.fen, zle.pv.join(' '), zle.motywy.join(' '), '|', zle.m!.opis)
      expect(trafne / nasze.length).toBeGreaterThanOrEqual(celnosc)
      // związanie kiedyś prawie nie było wykrywane
      if (klucz === 'pin') expect(trafne / ich).toBeGreaterThanOrEqual(0.5)
    })
  }
})
