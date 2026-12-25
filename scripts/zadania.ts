// Czyta strumieniem bazę zadań Lichess (CC0, ok. 310 MB, nic nie zapisuje poza wynikiem),
// filtruje po jakości i losuje równą próbkę z każdego przedziału trudności do public/zadania/.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createReadStream } from 'node:fs'
import { Readable } from 'node:stream'
import { createInterface } from 'node:readline'
import { createZstdDecompress } from 'node:zlib'

const URL_BAZY = 'https://database.lichess.org/lichess_db_puzzle.csv.zst'
const SZEROKOSC = 100
const NA_PRZEDZIAL = 1500
const plik = process.argv[2] // opcjonalnie: już pobrany plik

let ziarno = 1
const los = () => (ziarno = (ziarno * 48271) % 2147483647) / 2147483647

async function zrodlo(): Promise<Readable> {
  if (plik) return createReadStream(plik)
  const odp = await fetch(URL_BAZY)
  if (!odp.ok || !odp.body) throw new Error(`HTTP ${odp.status}`)
  return Readable.fromWeb(odp.body as never)
}

/** [FEN przed ruchem rywala, ruchy UCI, rating, motywy] */
type Zadanie = [string, string, number, string]

const kosze = new Map<number, Zadanie[]>()
const widziane = new Map<number, number>()
let wszystkie = 0

const wejscie = await zrodlo()
const rozpakowane = wejscie.pipe(createZstdDecompress())
wejscie.on('error', (e) => rozpakowane.destroy(e))
let naglowek: string[] | null = null
for await (const linia of createInterface({ input: rozpakowane, crlfDelay: Infinity })) {
  const pola = linia.split(',')
  if (!naglowek) { naglowek = pola; continue }
  wszystkie++
  const w = (n: string) => pola[naglowek!.indexOf(n)]
  if (Number(w('RatingDeviation')) > 90 || Number(w('Popularity')) < 80 || Number(w('NbPlays')) < 300) continue
  const rating = Number(w('Rating'))
  const k = Math.floor(rating / SZEROKOSC) * SZEROKOSC
  const n = (widziane.get(k) ?? 0) + 1
  widziane.set(k, n)
  const kosz = kosze.get(k) ?? kosze.set(k, []).get(k)!
  const z: Zadanie = [w('FEN'), w('Moves'), rating, w('Themes')]
  if (kosz.length < NA_PRZEDZIAL) kosz.push(z)
  else {
    const j = Math.floor(los() * n)
    if (j < NA_PRZEDZIAL) kosz[j] = z
  }
}
// baza ma ponad 5 mln zadań; dużo mniej oznacza urwane pobieranie
if (wszystkie < 4_000_000) throw new Error(`Przeczytano tylko ${wszystkie} zadań, plik urwany?`)

await mkdir('public/zadania', { recursive: true })
const indeks: Record<number, number> = {}
for (const [k, lista] of [...kosze].sort((a, b) => a[0] - b[0])) {
  await writeFile(`public/zadania/${k}.json`, JSON.stringify(lista))
  indeks[k] = lista.length
}
await writeFile('public/zadania/indeks.json', JSON.stringify(indeks))
console.log(`Przejrzano ${wszystkie}, zapisano ${Object.values(indeks).reduce((a, b) => a + b, 0)} zadań w ${kosze.size} przedziałach.`)
