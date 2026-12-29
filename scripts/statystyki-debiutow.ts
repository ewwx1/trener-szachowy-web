// Statystyki ruchów w debiucie wg Elo, z prawdziwych partii Lichess (CC0) pobranych przez scripts/pobierz-partie.ts.
//   node scripts/statystyki-debiutow.ts   -> public/ruchy-debiutowe.json
// Pozycja trafia do pliku, gdy w przedziale Elo ma co najmniej MIN partii.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { Chess } from 'chess.js'
import { SRODKI, przedzial } from '../src/logika/debiutBota.ts'

const KAT = 'testy/wyniki/pomiar'
const MIN = 30
const POLRUCHY = 24
interface Wezel { n: number[]; d: Map<string, Wezel> }
const nowy = (): Wezel => ({ n: SRODKI.map(() => 0), d: new Map() })
const korzen = nowy()
let partii = 0
const filtr = process.argv[2] // np. 2025-09: tylko jeden miesiąc, do sprawdzania powtarzalności
const pliki = readdirSync(KAT).filter((f) => /^partie-\d{4}-\d\d\.txt$/.test(f) && (!filtr || f.includes(filtr)))
for (const f of pliki) for (const l of readFileSync(`${KAT}/${f}`, 'utf8').split('\n')) {
  const t = l.split('\t')
  if (t.length < 6 || Math.abs(Number(t[0]) - Number(t[1])) > 200) continue
  const k = przedzial((Number(t[0]) + Number(t[1])) / 2)
  partii++
  let w = korzen
  w.n[k]++
  for (const san of t[5].split(' ', POLRUCHY)) {
    let d = w.d.get(san)
    if (!d) w.d.set(san, d = nowy())
    d.n[k]++
    w = d
  }
}
// najpierw drzewo po kolejności ruchów, potem łączenie przestawień w jednej pozycji
const pozycje = new Map<string, Map<string, number[]>>()
const gra = new Chess()
const idz = (w: Wezel) => {
  // rzadkie przestawienia pomijamy: poniżej 3 partii nie zmieniają obrazu, a kosztują pamięć i czas
  if (Math.max(...w.n) < 3 || !w.d.size) return
  const klucz = gra.fen().split(' ').slice(0, 4).join(' ')
  let m = pozycje.get(klucz)
  if (!m) pozycje.set(klucz, m = new Map())
  for (const [san, d] of w.d) {
    const r = gra.move(san)
    const uci = r.from + r.to + (r.promotion ?? '')
    const s = m.get(uci) ?? SRODKI.map(() => 0)
    m.set(uci, s.map((x, i) => x + d.n[i]))
    idz(d)
    gra.undo()
  }
}
idz(korzen)
const wynik: Record<string, Record<string, number>[]> = {}
let ile = 0
for (const [klucz, m] of pozycje) {
  const wg = SRODKI.map((_, i) => {
    const suma = [...m.values()].reduce((s, x) => s + x[i], 0)
    if (suma < MIN) return {}
    ile++
    return Object.fromEntries([...m].filter(([, x]) => x[i] > 0).sort((a, b) => b[1][i] - a[1][i]).map(([u, x]) => [u, x[i]]))
  })
  if (wg.some((x) => Object.keys(x).length)) wynik[klucz] = wg
}
const plik = filtr ? `${KAT}/ruchy-${filtr}.json` : 'public/ruchy-debiutowe.json'
writeFileSync(plik, JSON.stringify({ zrodlo: `Lichess ${pliki.map((f) => f.slice(7, 14)).join(' i ')}, blitz i rapid`, partii, srodki: SRODKI, pozycje: wynik }))
console.log(plik, { partii, pozycji: Object.keys(wynik).length, 'pozycja x Elo': ile })
