// Zestawienie wyników z scripts/pomiar-bota.ts.   node scripts/pomiar-wynik.ts <Elo>
import { readFileSync, readdirSync } from 'node:fs'
const elo = process.argv[2]
interface W { i: number; nr: number; e: number; c: number; b: number; b1: number; p: number; w: number; tc?: string }
const czyt = (t: string): W[] => readdirSync('testy/wyniki/pomiar').filter((f) => f.startsWith(`${t}-${elo}-`) && f.endsWith('.jsonl'))
  .flatMap((f) => readFileSync(`testy/wyniki/pomiar/${f}`, 'utf8').split('\n').filter((l) => l.endsWith('}')).map((l) => JSON.parse(l)))
const poz = czyt('pozycje'), par = czyt('partie'), nowe = czyt('nowe')
const grupy = (w: W[]) => { const m = new Map<number, W[]>(); for (const x of w) m.set(x.i, [...(m.get(x.i) ?? []), x]); return [...m.values()] }
const proc = (x: number) => (100 * x).toFixed(1)
/** średnia i przedział 95% z losowania całych partii (ruchy jednej partii nie są niezależne) */
function boot(g: W[][], f: (w: W[]) => [number, number]) {
  const c = g.map(f), licz = (k: [number, number][]) => k.reduce((s, x) => s + x[0], 0) / Math.max(1e-9, k.reduce((s, x) => s + x[1], 0))
  const pr = Array.from({ length: 1000 }, () => licz(Array.from(c, () => c[Math.floor(Math.random() * c.length)]))).sort((a, b) => a - b)
  return [licz(c), pr[25], pr[975]] as const
}
const pokaz = (n: string, r: readonly number[], f = proc) => console.log(`  ${n.padEnd(34)} ${f(r[0])}  [${f(r[1])}, ${f(r[2])}]`)
const G = grupy(poz)
console.log(`Elo ${elo}: ${G.length} partii ludzi, ${poz.length} pozycji; ${grupy(par).length} partii bota, ${par.length} ruchów`)
const etapy: [string, (x: W) => boolean][] = [['wszystkie', () => true], ['ruchy 1-10', (x) => x.nr < 20], ['ruchy 11-25', (x) => x.nr >= 20 && x.nr < 50], ['ruchy 26+', (x) => x.nr >= 50], ['pozycja otwarta 20-80%', (x) => x.e > .2 && x.e < .8]]
for (const [n, f] of etapy) {
  console.log(n)
  for (const [k, t] of [['błąd >=10 pp', .1], ['gruby błąd >=20 pp', .2]] as const) {
    pokaz(`${k} człowiek`, boot(G, (g) => { const w = g.filter(f); return [w.filter((x) => x.c >= t).length, w.length] }))
    pokaz(`${k} bot (te same pozycje)`, boot(G, (g) => { const w = g.filter(f); return [w.filter((x) => x.b >= t).length, w.length] }))
    pokaz(`${k} bot bez odcięcia`, boot(G, (g) => { const w = g.filter(f); return [w.filter((x) => x.b1 >= t).length, w.length] }))
    pokaz(`${k} różnica bez odcięcia-człowiek`, boot(G, (g) => { const w = g.filter(f); return [w.filter((x) => x.b1 >= t).length - w.filter((x) => x.c >= t).length, w.length] }))
    pokaz(`${k} różnica bot-człowiek`, boot(G, (g) => { const w = g.filter(f); return [w.filter((x) => x.b >= t).length - w.filter((x) => x.c >= t).length, w.length] }))
  }
  pokaz('średnia strata człowiek', boot(G, (g) => { const w = g.filter(f); return [w.reduce((s, x) => s + x.c, 0), w.length] }))
  pokaz('średnia strata bot', boot(G, (g) => { const w = g.filter(f); return [w.reduce((s, x) => s + x.b, 0), w.length] }))
}
console.log('ruchy ludzi poza 95% sieci:', proc(poz.filter((x) => x.w >= .95).length / poz.length), '%; z nich błędów >=10 pp:', proc(poz.filter((x) => x.w >= .95 && x.c >= .1).length / poz.filter((x) => x.w >= .95).length), '%')
// Serie: ile razy częściej błąd zdarza się po własnym błędzie. Tylko pozycje 10-90%, żeby nie mylić serii z przegraną partią
const serie = (g: W[][], pole: 'c' | 'b', t: number) => boot(g, (w) => {
  let po = 0, n = 0
  for (const x of w) { const q = w.find((y) => y.nr === x.nr - 2); if (q && x.e > .1 && x.e < .9 && q[pole] >= t) { n++; if (x[pole] >= t) po++ } }
  return [po, n]
})
const baza = (g: W[][], pole: 'c' | 'b', t: number) => boot(g, (w) => { const q = w.filter((x) => x.nr >= 2 && x.e > .1 && x.e < .9); return [q.filter((x) => x[pole] >= t).length, q.length] })
const rozrzut = (g: W[][], pole: 'c' | 'b', t: number) => { // wariancja liczby błędów na stronę / wariancja przy błędach niezależnych
  const s = g.flatMap((w) => [0, 1].map((k) => w.filter((x) => x.nr % 2 === k && x.e > .1 && x.e < .9)).filter((w) => w.length >= 8))
  const p = s.flat().filter((x) => x[pole] >= t).length / s.flat().length
  return s.reduce((a, w) => a + (w.filter((x) => x[pole] >= t).length - p * w.length) ** 2, 0) / s.reduce((a, w) => a + p * (1 - p) * w.length, 0)
}
for (const t of [.1, .2]) {
  console.log(`serie, próg ${t * 100} pp`)
  for (const [n, g, pole] of [['ludzie', G, 'c'], ['bot w pozycjach ludzi', G, 'b'], ['bot w swoich partiach', grupy(par), 'c'], ['nowy bot w swoich partiach', grupy(nowe), 'c'],
    ['ludzie do 30. ruchu', G.map((g) => g.filter((x) => x.nr < 60)), 'c'], ['bot do 30. ruchu', grupy(par).map((g) => g.filter((x) => x.nr < 60)), 'c'], ['nowy bot do 30. ruchu', grupy(nowe).map((g) => g.filter((x) => x.nr < 60)), 'c']] as const) {
    if (!g.length) continue
    pokaz(`${n}: częstość`, baza(g as W[][], pole, t)); pokaz(`${n}: zaraz po własnym błędzie`, serie(g as W[][], pole, t))
    console.log(`  ${n}: rozrzut między partiami ${rozrzut(g as W[][], pole, t).toFixed(2)} (1 = brak dobrych i złych dni)`)
  }
}
