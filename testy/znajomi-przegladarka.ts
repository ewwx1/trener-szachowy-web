// Dwóch graczy w dwóch osobnych przeglądarkowych profilach (komputer i telefon), przez prawdziwe serwery MQTT.
// Potrzebuje internetu. Uruchom: node testy/znajomi-przegladarka.ts  (ADRES=... testuje opublikowaną stronę)
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium, devices, type Page } from 'playwright-core'
import { build, preview } from 'vite'

let adres = process.env.ADRES
let serwer: Awaited<ReturnType<typeof preview>> | undefined
if (!adres) {
  const budowa = { outDir: 'testy/wyniki/dist-znajomi' }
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

const stan = (s: Page) => s.locator('main').evaluate((m) => ({ ...(m as HTMLElement).dataset }) as Record<string, string>)
const czekaj = (s: Page, klucz: string, wartosc: string) =>
  s.waitForFunction(([k, w]) => (document.querySelector('main') as HTMLElement | null)?.dataset[k] === w, [klucz, wartosc] as const, { timeout: 30_000 })
const kliknij = (s: Page, nazwa: string) => s.getByRole('button', { name: nazwa, exact: true }).first().click()
const napis = (s: Page, t: string | RegExp) => s.getByText(t).first().waitFor({ timeout: 30_000 })
async function ruch(s: Page, uci: string) {
  try { await czekaj(s, 'ruchGracza', 'true') } catch (e) {
    console.log(uci, await stan(s), await s.locator('aside').innerText())
    throw e
  }
  await s.locator(`[data-square="${uci.slice(0, 2)}"]`).click()
  await s.locator(`[data-square="${uci.slice(2, 4)}"]`).click()
}
const oceny = (s: Page) => s.waitForFunction(() => !document.querySelector('.werdykt')!.textContent!.includes('oceniam'), null, { timeout: 60_000 })

// komputer zakłada grę 5 + 0 białymi, telefon dołącza kodem
await komputer.getByRole('radio', { name: '5 + 0', exact: true }).click()
await kliknij(komputer, 'Utwórz kod')
const kod = (await komputer.locator('.zaproszenie output').textContent())!
await komputer.screenshot({ path: 'testy/wyniki/znajomi-kod.png' })
await telefon.getByLabel('Kod od znajomego').fill('ZZZZZZ')
await kliknij(telefon, 'Dołącz')
await napis(telefon, 'Nie ma gry o takim kodzie')
await telefon.getByLabel('Kod od znajomego').fill(kod.toLowerCase())
await kliknij(telefon, 'Dołącz')
await telefon.locator('main.gra').waitFor({ timeout: 30_000 })
assert.equal((await stan(telefon)).kolor, 'b')
await komputer.locator('.zaproszenie').waitFor({ state: 'detached', timeout: 30_000 })

// ruchy przechodzą w obie strony, oceny widać u obu, cofać się nie da
for (const [i, u] of ['e2e4', 'e7e5', 'g1f3', 'b8c6'].entries()) {
  const chwila = Date.now()
  await ruch(i % 2 ? telefon : komputer, u)
  await czekaj(i % 2 ? komputer : telefon, 'ruchy', String(i + 1))
  console.log(`ruch ${u} doszedł po ${Date.now() - chwila} ms`)
}
await oceny(komputer); await oceny(telefon)
for (const s of [komputer, telefon]) {
  assert.equal(await s.locator('.ruchy .znaczek').count(), 4, 'nie ma ocen wszystkich ruchów')
  assert.equal(await s.getByRole('button', { name: 'Cofnij ruch' }).count(), 0, 'cofanie dostępne ze znajomym')
}
assert.equal(await komputer.getByRole('button', { name: 'Wskazówka' }).count() + await telefon.getByRole('button', { name: 'Wskazówka' }).count(), 0, 'wskazówka dostępna ze znajomym')

// czat
await telefon.getByLabel('Wiadomość do znajomego').fill('cześć z telefonu')
await kliknij(telefon, 'Wyślij')
await napis(komputer, 'cześć z telefonu')
await kliknij(komputer, 'Powodzenia!')
await telefon.locator('.czat li', { hasText: 'Powodzenia!' }).waitFor({ timeout: 30_000 })

// +15 s
await kliknij(komputer, '+15 s')
await telefon.waitForFunction(() => /^5:(0\d|1[0-5])$/.test(document.querySelectorAll('.zegar')[1].textContent!), null, { timeout: 30_000 })

// przewijanie w trakcie partii i obracanie planszy
await komputer.keyboard.press('ArrowLeft')
await czekaj(komputer, 'podglad', '3')
await kliknij(komputer, 'Na początek')
await czekaj(komputer, 'podglad', '0')
await kliknij(komputer, 'Na koniec')
await czekaj(komputer, 'podglad', '')
await kliknij(komputer, 'Obróć')

// remis odrzucony, potem powrót po odświeżeniu strony
await kliknij(komputer, 'Remis')
await napis(telefon, 'Znajomy proponuje remis')
await telefon.screenshot({ path: 'testy/wyniki/znajomi-telefon.png', fullPage: true })
assert.ok(await telefon.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'nie mieści się na telefonie')
await kliknij(telefon, 'Odrzuć')
await napis(komputer, 'Znajomy odrzucił remis')

await telefon.reload()
await telefon.getByRole('button', { name: /Wznów przerwaną partię/ }).click({ timeout: 90_000 })
await czekaj(telefon, 'ruchy', '4')
await ruch(komputer, 'f1c4')
await czekaj(telefon, 'ruchy', '5')
await ruch(telefon, 'f8c5')
await czekaj(komputer, 'ruchy', '6')
await oceny(komputer)
await komputer.screenshot({ path: 'testy/wyniki/znajomi-komputer.png' })

// remis przyjęty
await kliknij(telefon, 'Obróć')
await ruch(komputer, 'e1g1')
await czekaj(telefon, 'ruchy', '7')
await kliknij(komputer, 'Remis')
await kliknij(telefon, 'Przyjmij remis')
for (const s of [komputer, telefon]) await czekaj(s, 'koniec', 'zgoda obu graczy')
await komputer.locator('.podsumowanie').waitFor()

// rewanż: kolory się zamieniają, czat zostaje; teraz poddanie
await kliknij(komputer, 'Rewanż')
await telefon.getByRole('button', { name: 'Przyjmij rewanż' }).click({ timeout: 30_000 })
await czekaj(komputer, 'kolor', 'b')
await czekaj(telefon, 'kolor', 'w')
await napis(komputer, 'cześć z telefonu')
await ruch(telefon, 'e2e4')
try { await czekaj(komputer, 'ruchy', '1') } catch (e) {
  for (const s of [komputer, telefon]) console.log(await stan(s), await s.locator('aside').innerText())
  throw e
}
await ruch(komputer, 'e7e5')
await ruch(telefon, 'd1h5')
await ruch(komputer, 'b8c6')
await ruch(telefon, 'h5e5') // oddaje hetmana
await czekaj(komputer, 'ruchy', '5')
for (const s of [komputer, telefon]) {
  await oceny(s)
  assert.match(await s.locator('.werdykt').innerText(), /gruby błąd|przeoczenie/i, 'nie widać oceny błędu')
  assert.equal(await s.locator('.wyjasnienie').count(), 0, 'lepszy ruch widoczny w trakcie partii')
}
await kliknij(telefon, 'Poddaję')
await kliknij(telefon, 'Na pewno?')
await czekaj(komputer, 'koniec', 'poddanie')
for (const s of [komputer, telefon]) await s.locator('.wyjasnienie').first().waitFor()

// trzecia partia: przerwanie przed pierwszym ruchem
await kliknij(telefon, 'Rewanż')
await komputer.getByRole('button', { name: 'Przyjmij rewanż' }).click({ timeout: 30_000 })
await czekaj(komputer, 'kolor', 'w')
await czekaj(telefon, 'kolor', 'b')
// od razu, zanim nowe łącze zdąży się zestawić
await kliknij(komputer, 'Przerwij')
await napis(telefon, 'Znajomy przerwał partię')

assert.deepEqual(bledy, [], bledy.join('\n'))
console.log('gra ze znajomym: działa')
await przegladarka.close()
await serwer?.httpServer.close()
