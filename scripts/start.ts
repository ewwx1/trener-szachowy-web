// Start dwuklikiem (Start.cmd): buduje grę, podaje ją pod stałym adresem i otwiera przeglądarkę.
// Adres jest zawsze ten sam, bo od niego zależy, gdzie przeglądarka trzyma zapisane partie.
import { execSync, spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { build, preview } from 'vite'

const PORT = 5173
const ADRES = `http://localhost:${PORT}`

const otworz = () => {
  if (process.env.BEZ_PRZEGLADARKI) return
  // Chrome, a gdy go nie ma, domyślna przeglądarka
  spawn('cmd', ['/c', `start "" chrome ${ADRES} || start "" ${ADRES}`], { stdio: 'ignore', windowsVerbatimArguments: true })
}

const juzDziala = await fetch(ADRES).then((r) => r.text(), () => null)
if (juzDziala?.includes('<title>Trener szachowy</title>')) {
  console.log('Gra już działa. Otwieram przeglądarkę.')
  otworz()
} else if (juzDziala !== null) {
  console.error(`Adres ${ADRES} zajmuje inny program. Zamknij go i spróbuj jeszcze raz.`)
  process.exitCode = 1
} else {
  if (!existsSync('public/maia3/maia3_simplified.onnx') || !existsSync('public/debiuty.json') || !existsSync('public/linie.json') || !existsSync('public/zadania/indeks.json'))
    execSync('node scripts/setup.ts', { stdio: 'inherit' })
  console.log('Przygotowuję grę...')
  await build({ logLevel: 'error' })
  await preview({ preview: { port: PORT, strictPort: true }, logLevel: 'error' })
  console.log(`Gra działa: ${ADRES}\nNie zamykaj tego okna, dopóki grasz.`)
  otworz()
}
