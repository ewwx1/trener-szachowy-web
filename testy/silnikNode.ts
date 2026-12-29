import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import type { Ksiazka } from '../src/logika/ksiazka'
import { silnikUci } from '../src/logika/uci'

/** Ten sam plik Stockfisha co w przeglądarce, uruchomiony w Node. */
export function silnikNode() {
  const p = spawn(process.execPath, ['node_modules/stockfish/bin/stockfish-19-lite-single.js'])
  const linie = createInterface({ input: p.stdout })
  const silnik = silnikUci({
    wyslij: (l) => p.stdin.write(l + '\n'),
    nasluchuj: (f) => linie.on('line', f),
  })
  return { ...silnik, zamknij: () => p.kill() }
}

export const ksiazka = (): Ksiazka => JSON.parse(readFileSync('public/debiuty.json', 'utf8'))
