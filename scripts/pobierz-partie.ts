// Próbka partii ludzi do pomiarów i statystyk debiutów (Lichess, CC0). Zapis do testy/wyniki/pomiar/, poza repo.
//   node scripts/pobierz-partie.ts 2025-09 [sekundy]
import { createWriteStream, mkdirSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { Readable } from 'node:stream'
import { createZstdDecompress } from 'node:zlib'

const [miesiac, sekundy = '100'] = process.argv.slice(2)
mkdirSync('testy/wyniki/pomiar', { recursive: true })
const odp = await fetch(`https://database.lichess.org/standard/lichess_db_standard_rated_${miesiac}.pgn.zst`)
if (!odp.ok || !odp.body) throw new Error(`HTTP ${odp.status}`)
const wyjscie = createWriteStream(`testy/wyniki/pomiar/partie-${miesiac}.txt`)
const start = Date.now()
let h: Record<string, string> = {}
let wszystkie = 0, zapisane = 0
for await (const l of createInterface({ input: Readable.fromWeb(odp.body as never).pipe(createZstdDecompress()) })) {
  if (l[0] === '[') { const i = l.indexOf(' '); h[l.slice(1, i)] = l.slice(i + 2, -2); continue }
  if (!l.startsWith('1.')) continue
  wszystkie++
  const [baza, dodatek] = (h.TimeControl ?? '').split('+').map(Number)
  const czas = baza + 40 * dodatek // blitz i rapid; w bullecie decyduje zegar
  const elo = [Number(h.WhiteElo), Number(h.BlackElo)]
  const ludzie = h.WhiteTitle !== 'BOT' && h.BlackTitle !== 'BOT'
  if (czas >= 180 && czas < 1500 && ludzie && elo.every((e) => e >= 700 && e < 2100) && h.Termination !== 'Abandoned' && h.Termination !== 'Rules infraction') {
    const ruchy = l.replace(/\{[^}]*\}|\d+\.+|[?!]+|1-0|0-1|1\/2-1\/2|\*/g, ' ').trim().replace(/\s+/g, ' ')
    wyjscie.write(`${elo[0]}\t${elo[1]}\t${h.TimeControl}\t${h.Result}\t${h.Termination}\t${ruchy}\n`)
    zapisane++
  }
  h = {}
  if (Date.now() - start > Number(sekundy) * 1000) break
}
await new Promise((ok) => wyjscie.end(ok))
console.log(`${miesiac}: przejrzane ${wszystkie}, zapisane ${zapisane}`)
process.exit(0)
