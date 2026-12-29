// Debiuty: ruchy sieci Maia-3 a ruchy ludzi z tego samego przedziału Elo.
//   node scripts/pomiar-debiutow.ts <Elo> <pozycji>
import { readFileSync } from 'node:fs'
import * as ort from 'onnxruntime-web/wasm'
import { przedzial } from '../src/logika/debiutBota.ts'
import { rozkladRuchow } from '../src/silniki/maia-bot.ts'
const elo = Number(process.argv[2]), ile = Number(process.argv[3]), k = przedzial(elo)
type S = { pozycje: Record<string, Record<string, number>[]> }
const czyt = (f: string): S => JSON.parse(readFileSync(f, 'utf8'))
const S = czyt('public/ruchy-debiutowe.json'), A = czyt('testy/wyniki/pomiar/ruchy-2025-09.json'), B = czyt('testy/wyniki/pomiar/ruchy-2025-11.json')
ort.env.wasm.numThreads = 1
const siec = await ort.InferenceSession.create(readFileSync('public/maia3/maia3_simplified.onnx'))
const indeksy = JSON.parse(readFileSync('public/maia3/all_moves_maia3.json', 'utf8'))
const udzialy = (m: Record<string, number>) => { const s = Object.values(m).reduce((a, b) => a + b, 0); return Object.fromEntries(Object.entries(m).map(([u, n]) => [u, n / s])) }
const tvd = (a: Record<string, number>, b: Record<string, number>) => [...new Set([...Object.keys(a), ...Object.keys(b)])].reduce((s, u) => s + Math.abs((a[u] ?? 0) - (b[u] ?? 0)), 0) / 2
const lista = Object.entries(S.pozycje).map(([f, w]) => ({ f, m: w[k], n: Object.values(w[k]).reduce((a, b) => a + b, 0) })).filter((x) => x.n >= 400 && A.pozycje[x.f]?.[k] && B.pozycje[x.f]?.[k]).sort((a, b) => b.n - a.n).slice(0, ile)
const r: { f: string; n: number; siec: number; ludzie: number; uciete: number; h: Record<string, number>; q: Record<string, number> }[] = []
for (const { f, m, n } of lista) {
  const p = await rozkladRuchow(ort, siec, indeksy, `${f} 0 1`, elo, elo)
  let s = 0; const q: Record<string, number> = {}
  for (const x of p) { q[x.uci] = x.p; s += x.p; if (s >= 0.95) break }
  const h = udzialy(m)
  r.push({ f, n, h, q: udzialy(q), siec: tvd(h, udzialy(q)), ludzie: tvd(udzialy(A.pozycje[f][k]), udzialy(B.pozycje[f][k])), uciete: Object.entries(h).filter(([u]) => !q[u]).reduce((a, [, x]) => a + x, 0) })
}
const N = r.reduce((s, x) => s + x.n, 0), sr = (g: (x: typeof r[0]) => number) => (100 * r.reduce((s, x) => s + x.n * g(x), 0) / N).toFixed(1)
const roznica = (x: typeof r[0]) => Math.max(...Object.keys({ ...x.h, ...x.q }).map((u) => Math.abs((x.h[u] ?? 0) - (x.q[u] ?? 0))))
console.log(`Elo ${elo}, pozycji ${r.length}. Różnica rozkładów (pp, ważona): sieć-ludzie ${sr((x) => x.siec)}, wrzesień-listopad ${sr((x) => x.ludzie)}; ruchy ludzi, których bot nigdy nie zagra ${sr((x) => x.uciete)}%; największa różnica jednego ruchu śr. ${sr(roznica)}; pozycje z ruchem o >10 pp innym: ${sr((x) => +(roznica(x) > .1))}% wagi`)
const pokaz = (q: Record<string, number>) => Object.entries(q).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([u, x]) => `${u} ${(100 * x).toFixed(0)}`).join(', ')
for (const x of [r[0], ...r.slice(1).sort((a, b) => b.n * b.siec - a.n * a.siec).slice(0, 6)]) console.log(x.f, x.n, '\n  ludzie', pokaz(x.h), '\n  sieć  ', pokaz(x.q))
process.exit(0)
