// Jednorazowe przygotowanie dane/debiuty-dane.json (plik jest w repozytorium, zwykle nie trzeba tego uruchamiać).
//   node scripts/debiuty-dane.ts partie  - popularność nazw z prawdziwych partii Lichess (czyta bazę przez 75 s)
//   node scripts/debiuty-dane.ts oceny [procesy] - ocena Stockfisha po ostatnim ruchu każdej linii (kilkanaście minut)
import { spawn } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { Readable } from 'node:stream'
import { createZstdDecompress } from 'node:zlib'
import { Chess } from 'chess.js'

const PLIK = 'dane/debiuty-dane.json'
interface Dane { zrodlo: string; partii: number; partie: Record<string, [number, number, number]>; wezly: number; oceny: Record<string, number | string> }
const dane: Dane = existsSync(PLIK) ? JSON.parse(readFileSync(PLIK, 'utf8')) : { zrodlo: '', partii: 0, partie: {}, wezly: 0, oceny: {} }
const zapisz = () => writeFileSync(PLIK, JSON.stringify(dane))
const co = process.argv[2]

if (co === 'partie') {
  const MIESIAC = '2025-09'
  const odp = await fetch(`https://database.lichess.org/standard/lichess_db_standard_rated_${MIESIAC}.pgn.zst`)
  if (!odp.ok || !odp.body) throw new Error(`HTTP ${odp.status}`)
  const start = Date.now()
  let h: Record<string, string> = {}
  dane.partie = {}; dane.partii = 0
  dane.zrodlo = `Lichess ${MIESIAC}, partie rankingowe blitz i rapid, obaj gracze 1100-1799 w skali Lichess`
  for await (const l of createInterface({ input: Readable.fromWeb(odp.body as never).pipe(createZstdDecompress()) })) {
    if (l[0] === '[') { const i = l.indexOf(' '); h[l.slice(1, i)] = l.slice(i + 2, -2); continue }
    if (!l.startsWith('1.')) continue
    const [baza, dodatek] = (h.TimeControl ?? '').split('+').map(Number)
    const czas = baza + 40 * dodatek
    const naPoziomie = [h.WhiteElo, h.BlackElo].every((e) => Number(e) >= 1100 && Number(e) < 1800)
    if (czas >= 180 && czas < 1500 && naPoziomie && h.Opening) {
      const d = (dane.partie[h.Opening] ??= [0, 0, 0])
      d[h.Result === '1-0' ? 0 : h.Result === '0-1' ? 2 : 1]++
      dane.partii++
    }
    h = {}
    if (Date.now() - start > 75_000) break
  }
  zapisz()
  console.log(`${dane.partii} partii, ${Object.keys(dane.partie).length} nazw.`)
  process.exit(0)
} else if (co === 'oceny') {
  dane.wezly = 200_000
  const linie: { ruchy: string }[] = JSON.parse(readFileSync('public/linie.json', 'utf8')).linie
  const doZrobienia = linie.map((l) => l.ruchy).filter((r) => dane.oceny[r] === undefined)
  let nr = 0
  await Promise.all(Array.from({ length: Number(process.argv[3] ?? 4) }, async () => {
    const p = spawn(process.execPath, ['node_modules/stockfish/bin/stockfish-19-lite-single.js'])
    let odbierz = (_: string) => {}
    createInterface({ input: p.stdout }).on('line', (l) => odbierz(l))
    const wyslij = (tekst: string, koniec: string, kazda?: (l: string) => void) => new Promise<void>((ok) => {
      odbierz = (l) => { kazda?.(l); if (l.startsWith(koniec)) ok() }
      p.stdin.write(`${tekst}\n`)
    })
    await wyslij('uci', 'uciok')
    while (nr < doZrobienia.length) {
      const ruchy = doZrobienia[nr++]
      const gra = new Chess()
      for (const san of ruchy.split(' ')) gra.move(san)
      if (gra.isGameOver()) { dane.oceny[ruchy] = gra.isCheckmate() ? (gra.turn() === 'w' ? '#-0' : '#0') : 0; continue }
      const znak = gra.turn() === 'w' ? 1 : -1
      await wyslij('ucinewgame\nisready', 'readyok')
      await wyslij(`position fen ${gra.fen()}\ngo nodes ${dane.wezly}`, 'bestmove', (l) => {
        const m = / score (cp|mate) (-?\d+) (?!lowerbound|upperbound)/.exec(l)
        if (m) dane.oceny[ruchy] = m[1] === 'cp' ? znak * Number(m[2]) : `#${znak * Number(m[2])}`
      })
      if (nr % 200 === 0) { zapisz(); console.log(`${nr}/${doZrobienia.length}`) }
    }
    p.kill()
  }))
  zapisz()
  console.log(`Ocenione linie: ${Object.keys(dane.oceny).length}.`)
} else console.log('Podaj: partie albo oceny')
