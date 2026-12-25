// Pauza po grubym błędzie, brak pauzy po niedokładności, remis i przerwanie w grze z botem. Uruchom: node testy/pauza-przegladarka.ts
import assert from 'node:assert/strict'
import { Chess } from 'chess.js'
import { chromium } from 'playwright-core'
import { build, preview } from 'vite'

const budowa = { outDir: 'testy/wyniki/dist-pauza' }
await build({ build: budowa, logLevel: 'error' })
const serwer = await preview({ build: budowa, preview: { port: 0 }, logLevel: 'error' })
const przegladarka = await chromium.launch({ channel: process.env.KANAL ?? 'msedge' })
const s = await przegladarka.newPage({ viewport: { width: 1280, height: 860 } })
const bledy: string[] = []
s.on('pageerror', (e) => bledy.push(String(e)))
s.on('console', (m) => { if (m.type() === 'error') bledy.push(m.text()) })
await s.goto(serwer.resolvedUrls!.local[0])

const stan = () => s.locator('main').evaluate((m) => ({ ...(m as HTMLElement).dataset }) as Record<string, string>)
const czekaj = (k: string, w: string) => s.waitForFunction(([k, w]) => (document.querySelector('main') as HTMLElement | null)?.dataset[k] === w, [k, w] as const, { timeout: 40_000 })
const kliknij = (n: string) => s.getByRole('button', { name: n, exact: true }).first().click()

/** otwiera przerwaną partię z podaną historią; gracz gra białymi, bez zegara */
async function partia(ruchy: string) {
  await s.goto(serwer.resolvedUrls!.local[0])
  await s.locator('button:text-is("Zagraj"):enabled').waitFor({ timeout: 90_000 })
  const gra = new Chess()
  const lista = ruchy.split(' ').filter(Boolean).map((uci) => ({ uci, san: gra.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] }).san }))
  await s.evaluate((r) => localStorage.setItem('trener.partie', JSON.stringify([{ id: crypto.randomUUID(), data: new Date().toISOString(), kolorGracza: 'w', eloBota: 1450, ruchy: r }])), lista)
  await s.reload()
  await s.locator('button:text-is("Zagraj"):enabled').waitFor({ timeout: 90_000 })
  if (lista.length) await kliknij('Wznów przerwaną partię')
  else await kliknij('Zagraj')
  await czekaj('ruchGracza', 'true')
}
async function ruch(uci: string) {
  await s.locator(`[data-square="${uci.slice(0, 2)}"]`).click()
  await s.locator(`[data-square="${uci.slice(2, 4)}"]`).click()
}

// niedokładność: bot gra dalej, ruch jest podkreślony
await partia('e2e4 e7e5')
await ruch('g2g3')
await czekaj('ruchy', '4')
await s.locator('.werdykt .podkreslona').waitFor({ timeout: 30_000 })
await czekaj('widok', 'gra')
await czekaj('ruchGracza', 'true')
assert.equal(await s.locator('.ruchy .niedokladny').count(), 1)
await s.screenshot({ path: 'testy/wyniki/niedokladnosc.png' })
console.log('niedokładność: podkreślona, bez pauzy')

// gruby błąd: bot czeka
await partia('e2e4 e7e5 d1h5 b8c6')
await ruch('h5e5')
await czekaj('widok', 'czeka')
assert.equal((await stan()).ruchy, '5')
console.log('gruby błąd: bot czeka')

// remis: na starcie równej pozycji bot odmawia
await partia('e2e4 e7e5')
await kliknij('Remis')
await s.getByText('Bot odrzucił propozycję remisu').waitFor({ timeout: 30_000 })
console.log('remis w równej pozycji po 1 ruchu: odmowa')

// remis: bot bez hetmana przyjmuje
await partia('e2e4 e7e5 g1f3 d8g5 f3g5 a7a6 f1c4 a6a5 d2d4 a5a4')
await kliknij('Remis')
try { await czekaj('koniec', 'zgoda obu graczy') } catch (e) { console.log(await stan(), await s.locator('aside').innerText()); throw e }
console.log('remis, gdy bot stoi źle: przyjęty')

// przerwanie przed pierwszym ruchem usuwa partię
await partia('')
await kliknij('Przerwij')
await s.getByRole('heading', { name: 'Trener szachowy' }).waitFor()
assert.equal((await s.evaluate(() => JSON.parse(localStorage.getItem('trener.partie')!).length)), 1, 'przerwana partia została na liście') // zostaje tylko wstawiona
console.log('przerwanie: działa')

assert.deepEqual(bledy, [], bledy.join('\n'))
console.log('OK')
await przegladarka.close()
await serwer.httpServer.close()
