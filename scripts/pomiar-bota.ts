// Porównanie bota z ludźmi o tym samym Elo na partiach z scripts/pobierz-partie.ts. Oceny: Stockfish, to samo ustawienie dla obu stron.
//   node scripts/pomiar-bota.ts pozycje <Elo> <partii> <część> <części>   - te same pozycje: ruch człowieka i ruch bota
//   node scripts/pomiar-bota.ts partie  <Elo> <partii> <część> <części>   - całe partie bot kontra bot
//   node scripts/pomiar-bota.ts nowe    <Elo> <partii> <część> <części>   - to samo z debiutem ze statystyk i bez odcięcia
import { spawn } from 'node:child_process'
import { appendFileSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import * as ort from 'onnxruntime-web/wasm'
import { Chess } from 'chess.js'
import { szansa } from '../src/logika/ocena.ts'
import { rozkladZPartii } from '../src/logika/debiutBota.ts'
import { rozkladRuchow, wylosuj } from '../src/silniki/maia-bot.ts'

const KAT = 'testy/wyniki/pomiar'
const WEZLY = 60_000
const [tryb, eloT, ileT, czescT, czesciT] = process.argv.slice(2)
const elo = Number(eloT), ile = Number(ileT), czesc = Number(czescT), czesci = Number(czesciT)
const plik = `${KAT}/${tryb}-${elo}-${czesc}.jsonl`
writeFileSync(plik, '')

let ziarno = 1000 * elo + czesc * 77 + (tryb === 'pozycje' ? 0 : 5)
const los = () => (ziarno = (ziarno * 48271) % 2147483647) / 2147483647

ort.env.wasm.numThreads = 1
const siec = await ort.InferenceSession.create(readFileSync('public/maia3/maia3_simplified.onnx'))
const indeksy = JSON.parse(readFileSync('public/maia3/all_moves_maia3.json', 'utf8'))

const p = spawn(process.execPath, ['node_modules/stockfish/bin/stockfish-19-lite-single.js'])
let odbierz = (_: string) => {}
createInterface({ input: p.stdout }).on('line', (l) => odbierz(l))
const wyslij = (tekst: string, koniec: string, kazda?: (l: string) => void) => new Promise<void>((ok) => {
  odbierz = (l) => { kazda?.(l); if (l.startsWith(koniec)) ok() }
  p.stdin.write(`${tekst}\n`)
})
await wyslij('uci', 'uciok')
/** szansa strony na ruchu */
async function ocen(g: Chess): Promise<number> {
  if (g.isCheckmate()) return 0
  if (g.isGameOver()) return 0.5
  let w = 0.5
  await wyslij('ucinewgame\nisready', 'readyok')
  await wyslij(`position fen ${g.fen()}\ngo nodes ${WEZLY}`, 'bestmove', (l) => {
    const m = / score (cp|mate) (-?\d+) (?!lowerbound|upperbound)/.exec(l)
    if (m) w = szansa(m[1] === 'cp' ? { cp: Number(m[2]) } : { mate: Number(m[2]) })
  })
  return w
}
const poRuchu = async (fen: string, uci: string) => {
  const g = new Chess(fen)
  g.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
  return 1 - await ocen(g)
}
const z = (x: number) => Math.round(x * 1000) / 1000

if (tryb === 'pozycje') {
  const partie = readdirSync(KAT).filter((f) => /^partie-\d{4}-\d\d\.txt$/.test(f)).sort().flatMap((f) => readFileSync(`${KAT}/${f}`, 'utf8').split('\n'))
    .map((l) => l.split('\t')).filter((t) => Math.abs(Number(t[0]) - elo) <= 60 && Math.abs(Number(t[1]) - elo) <= 60 && t[5].split(' ').length >= 20)
  const krok = Math.floor(partie.length / ile)
  for (let i = czesc; i < ile; i += czesci) {
    const t = partie[i * krok]
    const g = new Chess()
    let przed = await ocen(g)
    for (const [nr, san] of t[5].split(' ').entries()) {
      const fen = g.fen()
      const r = await rozkladRuchow(ort, siec, indeksy, fen, elo, elo)
      const m = g.move(san)
      const uci = m.from + m.to + (m.promotion ?? '')
      const po = 1 - await ocen(g)
      const x = los()
      const strata = async (u: string) => u === uci ? przed - po : przed - await poRuchu(fen, u)
      const a = wylosuj(r, 0.95, () => x).uci, b = wylosuj(r, 1, () => x).uci
      const sa = await strata(a), sb = a === b ? sa : await strata(b)
      const nrRuchu = r.findIndex((q) => q.uci === uci)
      const wyzej = r.slice(0, nrRuchu).reduce((s, q) => s + q.p, 0)
      appendFileSync(plik, JSON.stringify({ i, nr, e: z(przed), c: z(przed - po), b: z(sa), b1: z(sb), p: z(r[nrRuchu].p), w: z(wyzej), n: r.length, tc: t[2], kon: t[4] }) + '\n')
      przed = 1 - po
    }
  }
} else {
  const debiut = tryb === 'nowe' ? JSON.parse(readFileSync('public/ruchy-debiutowe.json', 'utf8')).pozycje : {}
  for (let i = czesc; i < ile; i += czesci) {
    const g = new Chess()
    let przed = await ocen(g)
    for (let nr = 0; nr < 160 && !g.isGameOver(); nr++) {
      const zPartii = rozkladZPartii(debiut, g.fen(), elo)
      const r = wylosuj(zPartii ?? await rozkladRuchow(ort, siec, indeksy, g.fen(), elo, elo), tryb === 'nowe' ? 1 : 0.95, los)
      g.move(r.san)
      const po = 1 - await ocen(g)
      appendFileSync(plik, JSON.stringify({ i, nr, e: z(przed), c: z(przed - po) }) + '\n')
      przed = 1 - po
    }
  }
}
p.kill()
console.log(plik, 'gotowe')
process.exit(0)
