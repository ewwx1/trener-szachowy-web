// Dwóch graczy chess_v2 przez prawdziwe serwery. Potrzebuje internetu. Uruchom: node testy/chess2-przegladarka.ts
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium, devices, type Page } from 'playwright-core'
import { build, preview } from 'vite'
import { cele, nazwaPola, odtworz2 } from '../src/logika/chess2.ts'

let adres = process.env.ADRES
let serwer: Awaited<ReturnType<typeof preview>> | undefined
if (!adres) {
  const budowa = { outDir: 'testy/wyniki/dist-chess2' }
  await build({ build: budowa, logLevel: 'error' })
  serwer = await preview({ build: budowa, preview: { port: 0 }, logLevel: 'error' })
  adres = serwer.resolvedUrls!.local[0]
}
const przegladarka = await chromium.launch({ channel: process.env.KANAL ?? 'msedge' })
const bledy: string[] = []
await mkdir('testy/wyniki', { recursive: true })

async function gracz(nazwa: string, opcje: Parameters<typeof przegladarka.newContext>[0]) {
  const s = await (await przegladarka.newContext(opcje)).newPage()
  s.on('pageerror', (e) => bledy.push(`${nazwa}: ${e}`))
  s.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('WebSocket')) bledy.push(`${nazwa}: ${m.text()}`) })
  await s.goto(adres!)
  await s.locator('button:text-is("Zagraj"):enabled').waitFor({ timeout: 90_000 })
  return s
}

const komputer = await gracz('komputer', { viewport: { width: 1280, height: 860 } })
const telefon = await gracz('telefon', devices['Pixel 7'])
const czekaj = (s: Page, klucz: string, wartosc: string) =>
  s.waitForFunction(([k, w]) => (document.querySelector('main') as HTMLElement | null)?.dataset[k] === w, [klucz, wartosc] as const, { timeout: 30_000 })

await komputer.getByRole('button', { name: 'Utwórz kod do chess_v2' }).click()
const kod = (await komputer.locator('.zaproszenie output').textContent())!
await telefon.getByLabel('Kod od znajomego').fill(kod)
await telefon.getByRole('button', { name: 'Dołącz', exact: true }).click()
await telefon.locator('main.chess2').waitFor({ timeout: 30_000 })
await komputer.locator('.zaproszenie').waitFor({ state: 'detached', timeout: 30_000 })
const postac = await komputer.locator('main').getAttribute('data-postac')
assert.notEqual(await telefon.locator('main').getAttribute('data-postac'), postac, 'obaj mają tę samą postać')
console.log('kod', kod, 'postać', postac)

// 12 ruchów; pierwszy to ruch postaci, jeśli się da
// rywal widzi w miejscu postaci i hetmana zwykłe figury
for (const [ja, on] of [[komputer, telefon], [telefon, komputer]] as const) {
  assert.equal(await on.locator('.plansza [data-piece$="M"], .plansza [data-piece$="D"], .plansza [data-piece$="A"], .plansza [data-piece$="C"]').count(), 1, 'widać postać rywala')
  assert.equal(await ja.locator('.plansza [data-piece$="P"]').count(), 15, 'własny hetman ma wyglądać jak hetman')
}

const uci: string[] = []
for (let i = 0; i < 12; i++) {
  const { stan } = odtworz2(`${kod}-0`, uci)
  const ruchy = stan.pola.flatMap((f, x) => (f?.k === stan.tura ? cele(stan, nazwaPola(x)).map((c) => ({ u: nazwaPola(x) + c, postac: 'MBRC'.includes(f.t) })) : []))
  const u = ((i < 2 && ruchy.find((r) => r.postac)) || ruchy[(i * 7) % ruchy.length]).u
  const [ja, on] = i % 2 ? [telefon, komputer] : [komputer, telefon]
  await czekaj(ja, 'ruchGracza', 'true')
  await ja.locator(`[data-square="${u.slice(0, 2)}"]`).click()
  await ja.locator(`[data-square="${u.slice(2, 4)}"]`).click()
  uci.push(u)
  await czekaj(on, 'ruchy', String(i + 1))
  // ruch z wyborem awansu nie zdarza się w pierwszych 12 półruchach
}
console.log(uci.join(' '))
await komputer.keyboard.press('ArrowLeft')
await komputer.keyboard.press('ArrowRight')
await komputer.screenshot({ path: 'testy/wyniki/chess2-komputer.png' })
assert.ok(await telefon.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'nie mieści się na telefonie')
await telefon.screenshot({ path: 'testy/wyniki/chess2-telefon.png', fullPage: true })

await telefon.reload()
await telefon.getByRole('button', { name: /Wróć do partii chess_v2/ }).click({ timeout: 90_000 })
await czekaj(telefon, 'ruchy', '12')
await telefon.getByRole('button', { name: 'Poddaję' }).click()
await telefon.getByRole('button', { name: 'Na pewno?' }).click()
await czekaj(komputer, 'koniec', 'poddanie')
await komputer.getByRole('button', { name: /Rewanż/ }).click()
await telefon.getByRole('button', { name: 'Przyjmij rewanż' }).click({ timeout: 30_000 })
await czekaj(komputer, 'kolor', 'b')
await czekaj(telefon, 'kolor', 'w')

assert.deepEqual(bledy, [], bledy.join('\n'))
console.log('chess_v2: działa')
await przegladarka.close()
await serwer?.httpServer.close()
