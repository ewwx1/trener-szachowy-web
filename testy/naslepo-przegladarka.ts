// Dział „Na ślepo” w prawdziwej przeglądarce: ćwiczenia i początek partii bez figur.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright-core'
import { build, preview } from 'vite'

const budowa = { outDir: 'testy/wyniki/dist-naslepo' }
await build({ build: budowa, logLevel: 'error' })
const serwer = await preview({ build: budowa, preview: { port: 0 }, logLevel: 'error' })
const przegladarka = await chromium.launch({ channel: process.env.KANAL ?? 'msedge' })
const strona = await przegladarka.newPage({ viewport: { width: 1280, height: 800 } })
const bledy: string[] = []
strona.on('console', (m) => { if (m.type() === 'error') bledy.push(m.text()) })
strona.on('pageerror', (e) => bledy.push(String(e)))
await mkdir('testy/wyniki', { recursive: true })
const zdjecie = (n: string) => strona.screenshot({ animations: 'disabled', path: `testy/wyniki/naslepo-${n}.png` })
const kliknij = (nazwa: string | RegExp) => strona.getByRole('button', { name: nazwa }).first().click()
const pole = (p: string) => strona.locator(`.plansza [data-square="${p}"]`)
const czekajNaRuchy = (n: number) => strona.waitForFunction((x) => {
  const m = document.querySelector('main') as HTMLElement
  return Number(m.dataset.ruchy) === x && m.dataset.ruchGracza === 'true'
}, n, { timeout: 90_000 })
const widoczneFigury = () => strona.locator('.plansza [data-piece]').evaluateAll((l) => l.filter((e) => getComputedStyle(e).opacity !== '0').length)

try {
  await strona.goto(serwer.resolvedUrls!.local[0])
  await zdjecie('menu')
  await kliknij('Trener szachowy')
  await zdjecie('start')
  assert.ok(await strona.evaluate(() => document.documentElement.scrollHeight <= innerHeight), 'Start bez przewijania')
  await kliknij('Na ślepo')
  await zdjecie('lista')

  await kliknij('Ćwicz pola')
  for (let i = 0; i < 10; i++) await kliknij(i % 2 ? 'Tak' : 'Jasne')
  await strona.getByText(/Wynik:/).waitFor()
  await kliknij('Lista ćwiczeń')

  await kliknij('Ćwicz pamięć')
  await zdjecie('pamiec')
  await strona.locator('.plansza-cwiczenia [data-square="e4"]').click()
  await strona.getByRole('button', { name: 'Dalej' }).waitFor()
  await zdjecie('pamiec-odpowiedz')
  await kliknij('Lista ćwiczeń')

  await strona.getByRole('button', { name: 'Zagraj na ślepo' }).click()
  await czekajNaRuchy(0)
  assert.equal(await widoczneFigury(), 0, 'figury ukryte')
  await pole('e2').click()
  await pole('e4').click()
  await czekajNaRuchy(2)
  await strona.locator('.ruch-bota b').waitFor()
  assert.equal(await widoczneFigury(), 0)
  await zdjecie('partia')
  await strona.getByLabel('Twój ruch').fill('Sf3')
  await strona.getByLabel('Twój ruch').press('Enter')
  await czekajNaRuchy(4)
  await strona.getByLabel('Twój ruch').fill('Ke5')
  await strona.getByLabel('Twój ruch').press('Enter')
  await strona.getByText('Nie ma takiego ruchu').waitFor()
  await kliknij(/Pokaż planszę/)
  assert.ok((await widoczneFigury()) > 20, 'po podejrzeniu figury widać')
  await zdjecie('podejrzana')
  await strona.getByText('Podejrzenia planszy: 1.').waitFor()
  await strona.waitForTimeout(3300)
  assert.equal(await widoczneFigury(), 0, 'po 3 s znowu ukryte')
  await kliknij('Poddaję')
  await kliknij('Na pewno?')
  await strona.waitForTimeout(500)
  assert.ok((await widoczneFigury()) > 20, 'po partii figury widać')
  await zdjecie('koniec')
  assert.deepEqual(bledy, [])
  console.log('OK')
} catch (e) {
  await zdjecie('awaria')
  console.log(bledy)
  throw e
} finally {
  await przegladarka.close()
  await serwer.close()
}
