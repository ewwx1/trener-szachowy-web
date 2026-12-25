import { readFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { expect, it } from 'vitest'
import { przedzial, rozkladZPartii, SRODKI, type RuchyLudzi } from '../src/logika/debiutBota'
import { odciecie, wylosuj } from '../src/silniki/maia-bot'

const ruchy: RuchyLudzi = JSON.parse(readFileSync('public/ruchy-debiutowe.json', 'utf8')).pozycje
const START = new Chess().fen()

it('wybiera najbliższy przedział Elo', () => {
  expect(SRODKI[przedzial(1450)]).toBe(1500)
  expect(SRODKI[przedzial(850)]).toBe(900)
  expect(SRODKI[przedzial(2150)]).toBe(1900)
})

// pojedynczy ruch: 3 pp plus 1,5 pp na sam szum losowania 1000 prób
it('w 1000 losowań częstości średnio do 3 pp od partii ludzi', () => {
  let z = 7
  const los = () => (z = (z * 48271) % 2147483647) / 2147483647
  const po = (...san: string[]) => { const g = new Chess(); san.forEach((s) => g.move(s)); return g.fen() }
  for (const elo of [850, 1100, 1450, 1900]) for (const fen of [START, po('e4'), po('d4', 'd5'), po('e4', 'e5', 'Nf3', 'Nc6')]) {
    const r = rozkladZPartii(ruchy, fen, elo)!
    const n: Record<string, number> = {}
    for (let i = 0; i < 1000; i++) { const u = wylosuj(r, 1, los).uci; n[u] = (n[u] ?? 0) + 1 }
    for (const x of r) expect(Math.abs((n[x.uci] ?? 0) / 1000 - x.p), `${elo} ${fen} ${x.san}`).toBeLessThan(0.045)
    const srednio = r.reduce((s, x) => s + Math.abs((n[x.uci] ?? 0) / 1000 - x.p), 0) / r.length
    expect(srednio).toBeLessThan(0.03)
  }
})

it('każdy ruch z pliku jest legalny, a pozycja ma co najmniej 30 partii', () => {
  for (const [poz, wg] of Object.entries(ruchy)) {
    const legalne = new Set(new Chess(`${poz} 0 1`).moves({ verbose: true }).map((m) => m.from + m.to + (m.promotion ?? '')))
    for (const m of wg) {
      const n = Object.values(m)
      if (n.length) expect(n.reduce((a, b) => a + b, 0)).toBeGreaterThanOrEqual(30)
      for (const u of Object.keys(m)) expect(legalne.has(u), `${poz} ${u}`).toBe(true)
    }
  }
}, 60_000)

it('odcięcie rzadkich ruchów zależy od siły bota', () => {
  expect([850, 1100, 1450, 2150].map(odciecie)).toEqual([0.95, 0.95, 1, 1])
  expect(odciecie(1275)).toBeCloseTo(0.975)
})

it('poza debiutem nie ma danych, więc gra sieć', () => {
  expect(rozkladZPartii(ruchy, '8/8/4k3/8/8/4K3/4P3/8 w - - 0 1', 1450)).toBeNull()
})
