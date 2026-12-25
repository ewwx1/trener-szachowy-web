// Pobiera model Maia-3 i indeks ruchów, kopiuje Stockfisha i onnxruntime do public/, buduje książkę debiutów.
import { createHash } from 'node:crypto'
import { copyFile, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { Chess } from 'chess.js'
import type { Linia } from '../src/logika/baza.ts'

const korzen = join(dirname(fileURLToPath(import.meta.url)), '..')
const pub = (...c: string[]) => join(korzen, 'public', ...c)
const modul = (...c: string[]) => join(korzen, 'node_modules', ...c)

const MAIA = 'https://raw.githubusercontent.com/CSSLab/maia-platform-frontend/main/'
const MODEL = {
  url: MAIA + 'public/maia3/maia3_simplified.onnx',
  sha256: '47172964fecdc8ee8018e15059dc679baef550766bc7adacec227ada1288624b',
  cel: pub('maia3', 'maia3_simplified.onnx'),
}
const INDEKS = { url: MAIA + 'src/lib/engine/data/all_moves_maia3.json', cel: pub('maia3', 'all_moves_maia3.json') }
const NAZWY = 'https://raw.githubusercontent.com/lichess-org/chess-openings/master/'

async function pobierz(url: string) {
  const odp = await fetch(url)
  if (!odp.ok) throw new Error(`Nie udało się pobrać ${url}: HTTP ${odp.status}`)
  return Buffer.from(await odp.arrayBuffer())
}
const skrot = (dane: Buffer) => createHash('sha256').update(dane).digest('hex')

async function model() {
  if (existsSync(MODEL.cel) && skrot(await readFile(MODEL.cel)) === MODEL.sha256) {
    console.log('Model Maia-3: już jest, SHA-256 zgodne.')
    return
  }
  console.log('Pobieram model Maia-3 (ok. 46 MB)...')
  const dane = await pobierz(MODEL.url)
  const s = skrot(dane)
  if (s !== MODEL.sha256) {
    await rm(MODEL.cel, { force: true })
    throw new Error(`Zła suma SHA-256 modelu.\n  oczekiwana: ${MODEL.sha256}\n  otrzymana:  ${s}`)
  }
  await writeFile(MODEL.cel + '.tmp', dane)
  await rename(MODEL.cel + '.tmp', MODEL.cel)
  console.log('Model Maia-3: pobrany, SHA-256 zgodne.')
}

async function debiuty() {
  const cel = pub('debiuty.json')
  const ksiazka: Record<string, string> = {} // EPD -> nazwa linii kończącej się w tej pozycji ("" = tylko pozycja po drodze)
  const linie: Linia[] = []
  const dane = JSON.parse(await readFile(join(korzen, 'dane', 'debiuty-dane.json'), 'utf8'))
  for (const litera of 'abcde') {
    const tsv = (await pobierz(`${NAZWY}${litera}.tsv`)).toString('utf8')
    for (const wiersz of tsv.split('\n').slice(1)) {
      const [eco, nazwa, pgn] = wiersz.trim().split('\t')
      if (!pgn) continue
      const gra = new Chess()
      const ruchy: string[] = []
      for (const san of pgn.split(/\s+/)) {
        if (/^\d+\./.test(san)) continue
        ruchy.push(gra.move(san).san)
        ksiazka[gra.fen().split(' ').slice(0, 4).join(' ')] ??= ''
      }
      ksiazka[gra.fen().split(' ').slice(0, 4).join(' ')] = `${eco} ${nazwa}`
      linie.push({ eco, nazwa, ruchy: ruchy.join(' '), partie: dane.partie[nazwa], ocena: dane.oceny[ruchy.join(' ')] })
    }
  }
  await writeFile(cel, JSON.stringify(ksiazka))
  await writeFile(pub('linie.json'), JSON.stringify({ zrodlo: dane.zrodlo, partii: dane.partii, linie }))
  console.log(`Debiuty: ${linie.length} linii, ${Object.keys(ksiazka).length} pozycji.`)
}

await mkdir(pub('maia3'), { recursive: true })
await mkdir(pub('stockfish'), { recursive: true })
await mkdir(pub('ort'), { recursive: true })

for (const p of ['stockfish-19-lite-single.js', 'stockfish-19-lite-single.wasm'])
  await copyFile(modul('stockfish', 'bin', p), pub('stockfish', p))
await copyFile(modul('stockfish', 'Copying.txt'), pub('stockfish', 'Copying.txt'))
for (const p of ['ort-wasm-simd-threaded.mjs', 'ort-wasm-simd-threaded.wasm'])
  await copyFile(modul('onnxruntime-web', 'dist', p), pub('ort', p))
console.log('Stockfish i onnxruntime: skopiowane.')

await model()
await writeFile(INDEKS.cel, await pobierz(INDEKS.url))
console.log('Indeks ruchów: pobrany.')
await debiuty()
if (!existsSync(pub('zadania', 'indeks.json'))) {
  console.log('Zadania: czytam bazę Lichess (ok. 310 MB, chwilę to potrwa)...')
  await import('./zadania.ts')
}
console.log('Gotowe. Uruchom: npm run dev')
