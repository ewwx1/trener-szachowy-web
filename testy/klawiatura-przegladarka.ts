// Skróty klawiszowe, strzałki i animacje w prawdziwej przeglądarce. Uruchom: node testy/klawiatura-przegladarka.ts  (ADRES=... testuje opublikowaną stronę)
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { chromium, type Page } from 'playwright-core'
import { build, preview } from 'vite'

let adres = process.env.ADRES
let serwer: Awaited<ReturnType<typeof preview>> | undefined
if (!adres) {
  const budowa = { outDir: 'testy/wyniki/dist-klawiatura' }
  await build({ build: budowa, logLevel: 'error' })
  serwer = await preview({ build: budowa, preview: { port: 0 }, logLevel: 'error' })
  adres = serwer.resolvedUrls!.local[0]
}
await mkdir('testy/wyniki', { recursive: true })
const przegladarka = await chromium.launch({ channel: process.env.KANAL ?? 'msedge' })
const bledy: string[] = []
const SAN_DO_MATA = ['e2e4 e4', 'e7e5 e5', 'f1c4 Bc4', 'b8c6 Nc6', 'd1h5 Qh5', 'g8f6 Nf6']
const przedMatem = { id: 'mat', data: new Date().toISOString(), kolorGracza: 'w', eloBota: 1450, ruchy: SAN_DO_MATA.map((x) => ({ uci: x.split(' ')[0], san: x.split(' ')[1] })) }

async function karta(dane: Record<string, unknown> = {}) {
  const s = await (await przegladarka.newContext({ viewport: { width: 1280, height: 860 } })).newPage()
  s.on('pageerror', (e) => bledy.push(String(e)))
  s.on('console', (m) => { if (m.type() === 'error') bledy.push(m.text()) })
  await s.addInitScript((d) => { for (const [k, v] of Object.entries(d)) if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify(v)) }, dane)
  await s.goto(adres!)
  await s.locator('button:text-is("Zagraj"):enabled').waitFor({ timeout: 90_000 })
  return s
}
const dana = (s: Page, k: string) => s.locator('main').getAttribute(`data-${k}`)
const czekaj = (s: Page, k: string, w: string) => s.waitForFunction(([a, b]) => document.querySelector('main')?.getAttribute(`data-${a}`) === b, [k, w] as const, { timeout: 30_000 })
const wybrane = (s: Page) => s.locator('.plansza').getAttribute('data-wybrane')
const pole = (s: Page, p: string) => s.locator(`[data-square="${p}"]`)
const figury = (s: Page) => s.locator('.plansza [data-square]').evaluateAll((p) => p.map((x) => x.querySelector('[data-piece]')?.getAttribute('data-piece') ?? '-').join(''))
async function ruch(s: Page, u: string) { await pole(s, u.slice(0, 2)).click(); await pole(s, u.slice(2, 4)).click() }
/** klatki animacji zaraz po zdarzeniu */
async function film(s: Page, nazwa: string, ile = 5) { for (let i = 0; i < ile; i++) await s.locator('.plansza').screenshot({ path: `testy/wyniki/film-${nazwa}-${i}.png` }) }

async function wybieranie() {
  const s = await karta({ 'trener.partie': [przedMatem] })
  await s.getByRole('button', { name: /Wznów|Wróć do partii|Graj dalej/ }).first().click()
  await czekaj(s, 'ruch-gracza', 'true')
  for (const [k, p] of [['k', 'e1'], ['q', 'h5'], ['h', 'h5'], ['n', 'b1'], [' ', 'g1'], [' ', 'b1'], ['Q', 'h5'], ['Escape', '']]) {
    await s.keyboard.press(k)
    assert.equal(await wybrane(s), p, `klawisz "${k}"`)
  }
  // klik myszą, potem spacja: następna taka sama, bez przeciągania klawiaturą
  await pole(s, 'b1').click()
  await s.keyboard.press(' ')
  assert.equal(await wybrane(s), 'g1', 'spacja po kliknięciu')
  await s.locator('.plansza').screenshot({ path: 'testy/wyniki/klawisz-wybor.png' })
  // strzałki w trwającej partii
  await s.keyboard.press('ArrowLeft'); await czekaj(s, 'podglad', '5')
  await s.keyboard.press('ArrowUp'); await czekaj(s, 'podglad', '0')
  await s.keyboard.press('ArrowRight'); await czekaj(s, 'podglad', '1')
  await s.keyboard.press('ArrowDown'); await czekaj(s, 'podglad', '')
  // mat: król pada, potem konfetti
  await s.keyboard.press('q')
  await pole(s, 'f7').click()
  await film(s, 'mat', 8)
  await czekaj(s, 'koniec', 'mat')
  assert.equal(await s.locator('.plansza').getAttribute('data-mat'), 'b')
  assert.equal(await s.locator('.konfetti').count(), 1, 'brak konfetti po wygranej')
  await s.screenshot({ path: 'testy/wyniki/wygrana.png' })
}

async function debiuty() {
  const s = await karta()
  await s.locator('nav').getByRole('button', { name: 'Debiuty' }).click()
  await s.locator('details.kurs summary').first().click()
  await s.locator('details.kurs .grupa button').first().click()
  await czekaj(s, 'tryb', 'poznaj')
  const poczatek = await figury(s)
  for (const k of ['1', '2', '3']) { await s.keyboard.press('ArrowRight'); await czekaj(s, 'krok', k) }
  await s.waitForTimeout(1300) // rywal nie gra sam, gdy prowadzą strzałki
  assert.equal(await dana(s, 'krok'), '3')
  await s.screenshot({ path: 'testy/wyniki/debiut-strzalki.png' })
  await s.keyboard.press('ArrowLeft'); await czekaj(s, 'krok', '2')
  await s.keyboard.press('ArrowUp'); await czekaj(s, 'krok', '0')
  await s.waitForTimeout(400)
  assert.equal(await figury(s), poczatek)
  // własny ruch na planszy oddaje prowadzenie: rywal znów odpowiada sam
  const pierwszy = (await dana(s, 'nastepny'))!
  await ruch(s, pierwszy); await czekaj(s, 'krok', '2')
  // z pamięci strzałka w prawo nie może zdradzić ruchu
  await s.getByRole('radio', { name: 'Z pamięci' }).click(); await czekaj(s, 'krok', '0')
  await s.keyboard.press('ArrowRight')
  assert.equal(await dana(s, 'krok'), '0')
  await ruch(s, pierwszy); await czekaj(s, 'krok', '2')
  await s.waitForTimeout(400)
  const teraz = await figury(s)
  await s.keyboard.press('ArrowLeft'); await s.getByText('Oglądasz wcześniejszą pozycję').waitFor()
  await s.waitForTimeout(400)
  assert.notEqual(await figury(s), teraz)
  await s.keyboard.press('ArrowRight'); await s.waitForTimeout(400)
  assert.equal(await figury(s), teraz)
}

async function zadania() {
  const s = await karta()
  await s.locator('nav').getByRole('button', { name: 'Zadania' }).click()
  await czekaj(s, 'krok', '1')
  await s.waitForTimeout(500)
  const teraz = await figury(s)
  await s.keyboard.press('ArrowLeft'); await s.getByText('Oglądasz wcześniejszą pozycję').waitFor()
  await s.waitForTimeout(400)
  assert.notEqual(await figury(s), teraz)
  await s.keyboard.press('ArrowRight'); await s.waitForTimeout(400)
  assert.equal(await figury(s), teraz)
  await s.keyboard.press('ArrowRight') // dalej nic nie zdradza
  assert.equal(await dana(s, 'krok'), '1')
  // całe zadanie dobrze: zielony błysk
  const ruchy = (await dana(s, 'ruchy'))!.split(' ')
  for (let i = 1; i < ruchy.length; i += 2) {
    await czekaj(s, 'krok', String(i)); await s.waitForTimeout(300)
    await ruch(s, ruchy[i])
    if (ruchy[i][4]) await s.getByRole('button', { name: { q: 'Hetman', r: 'Wieża', b: 'Goniec', n: 'Skoczek' }[ruchy[i][4]]! }).click()
  }
  await czekaj(s, 'status', 'udane')
  await film(s, 'zadanie', 3)
  assert.equal(await s.locator('.blask').count(), 1)
}

async function tablica() {
  const s = await karta()
  await s.locator('nav').getByRole('button', { name: 'Analiza' }).click()
  await s.locator('main.przeglad').waitFor()
  await ruch(s, 'e2e4'); await s.waitForTimeout(300)
  await ruch(s, 'd7d5'); await s.waitForTimeout(300)
  await ruch(s, 'e4d5'); await film(s, 'bicie', 6)
  await ruch(s, 'e7e6'); await s.waitForTimeout(300)
  await ruch(s, 'f1b5'); await film(s, 'szach', 5)
  assert.equal(await s.locator('.plansza').getAttribute('data-szach'), 'b')
  // bez animacji wszystko zostaje na miejscu
  await s.getByRole('button', { name: 'Ustawienia' }).first().click()
  await s.getByText('Skróty klawiszowe').scrollIntoViewIfNeeded()
  await s.waitForTimeout(350)
  await s.screenshot({ path: 'testy/wyniki/ustawienia-skroty.png' })
  await s.locator('label', { hasText: 'Animacje' }).locator('input').click()
  await s.getByRole('button', { name: 'Gotowe' }).click()
  await s.keyboard.press('ArrowLeft'); await s.keyboard.press('ArrowRight')
  assert.deepEqual(await s.evaluate(() => document.getAnimations().map((a) => `${(a as CSSAnimation).animationName ?? (a as CSSTransition).transitionProperty} ${((a.effect as KeyframeEffect).target as Element).outerHTML.slice(0, 120)}`)), [], "animacje mimo wyłączenia")
}

async function bledyPowtorki() {
  const s = await karta({ 'trener.bledy': [{ id: 'b1', partiaId: 'mat', data: new Date().toISOString(), fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3', uci: 'g8f6', san: 'Nf6', najlepszyRuch: 'g7g6', kara: 'h5f7', etykieta: 'grubyBlad', strata: 0.9 },
    { id: 'b2', partiaId: 'mat', data: new Date(Date.now() - 1000).toISOString(), fen: 'rnbqkbnr/pppp1ppp/8/4p3/8/5P2/PPPPP1PP/RNBQKBNR w KQkq - 0 2', uci: 'g2g4', san: 'g4', najlepszyRuch: 'e2e4', kara: 'd8h4', etykieta: 'grubyBlad', strata: 0.5 }] })
  await s.locator('nav').getByRole('button', { name: /Moje błędy/ }).click()
  await s.locator('main.nauka').waitFor()
  await s.waitForTimeout(500)
  const start = await figury(s)
  await s.keyboard.press('n')
  assert.equal(await wybrane(s), 'c6')
  await s.keyboard.press(' ')
  assert.equal(await wybrane(s), 'g8')
  await s.keyboard.press('Escape')
  await ruch(s, 'g8f6')
  await s.getByRole('button', { name: 'Spróbuj jeszcze raz' }).waitFor({ timeout: 30_000 })
  const poBledzie = await figury(s)
  await s.keyboard.press('ArrowLeft'); await s.waitForTimeout(400)
  assert.equal(await figury(s), start, 'strzałka w lewo pokazuje pozycję sprzed ruchu')
  await s.getByRole('button', { name: 'Wróć', exact: true }).click(); await s.waitForTimeout(400)
  assert.equal(await figury(s), poBledzie)
  // strzałka w prawo: z cofniętej pozycji najpierw do bieżącej, dopiero potem następny błąd
  await s.keyboard.press('ArrowLeft'); await s.keyboard.press('ArrowRight'); await s.waitForTimeout(400)
  assert.equal(await dana(s, 'blad'), 'g8f6')
  assert.equal(await figury(s), poBledzie)
  await s.keyboard.press('ArrowRight'); await czekaj(s, 'blad', 'g2g4')
  // przejście dalej bez rozwiązania niczego nie zalicza
  await s.keyboard.press('ArrowRight'); await s.waitForTimeout(400)
  await s.getByText('Do poprawienia teraz: 1.').waitFor()
}

const wyniki = await Promise.allSettled([wybieranie(), debiuty(), zadania(), tablica(), bledyPowtorki()])
wyniki.forEach((w, i) => { if (w.status === 'rejected') console.log(['wybieranie', 'debiuty', 'zadania', 'tablica', 'moje błędy'][i], w.reason) })
await przegladarka.close()
await serwer?.httpServer.close()
assert.ok(wyniki.every((w) => w.status === 'fulfilled'))
assert.deepEqual(bledy, [], bledy.join('\n'))
console.log('klawiatura i animacje: działają')
process.exit(0)
