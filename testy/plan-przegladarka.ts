// Tryb „Nauka” w prawdziwej przeglądarce: cały dzień A i początek dnia B. Uruchom: node testy/plan-przegladarka.ts
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createInterface } from 'node:readline'
import { mkdir } from 'node:fs/promises'
import { Chess } from 'chess.js'
import { chromium } from 'playwright-core'
import { build, preview } from 'vite'

const budowa = { outDir: 'testy/wyniki/dist-plan' }
await build({ build: budowa, logLevel: 'error' })
const serwer = await preview({ build: budowa, preview: { port: 0 }, logLevel: 'error' })
const adres = serwer.resolvedUrls!.local[0]
const przegladarka = await chromium.launch({ channel: process.env.KANAL ?? 'msedge' })
const s = await przegladarka.newPage({ viewport: { width: 1280, height: 860 } })
const bledy: string[] = []
s.on('pageerror', (e) => bledy.push(String(e)))
s.on('console', (m) => { if (m.type() === 'error') bledy.push(m.text()) })
await mkdir('testy/wyniki', { recursive: true })

const zdjecie = (n: string) => s.screenshot({ path: `testy/wyniki/plan-${n}.png`, animations: 'disabled' })
const dane = (k: string) => s.locator('main').evaluate((m, k) => (m as HTMLElement).dataset[k] ?? '', k)
const kliknij = (n: string | RegExp) => s.getByRole('button', { name: n, exact: typeof n === 'string' }).first().click()
const ruch = async (uci: string) => {
  await s.locator(`[data-square="${uci.slice(0, 2)}"]`).click()
  await s.locator(`[data-square="${uci.slice(2, 4)}"]`).click()
}
const nauka = () => s.evaluate(() => JSON.parse(localStorage.getItem('trener.nauka') ?? 'null'))
const bezPrzewijania = async (co: string) =>
  assert.ok(await s.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${co}: poziome przewijanie`)

await s.goto(adres)
// jeden błąd do powtórki i partie blitz do wykresu i pomiaru
const gra = new Chess()
const ruchy = 'e2e4 e7e5 g1f3 b8c6 f1c4 g8f6'.split(' ').map((uci) => ({ uci, san: gra.move({ from: uci.slice(0, 2), to: uci.slice(2, 4) }).san, ocena: { strata: 0 } }))
await s.evaluate((ruchy) => {
  localStorage.setItem('trener.partie', JSON.stringify([720, 705, 741, 733, 762, 758].map((mojRanking, i) => ({
    id: `c${i}`, data: `2026-12-${18 - i}T12:00:00.000Z`, kolorGracza: 'w', eloBota: 1200, ruchy,
    chessCom: { przeciwnik: 'x', ranking: 700, tempo: 'blitz', mojRanking, wynik: '1-0', powod: 'mat' },
  })).reverse().sort((a, b) => b.data.localeCompare(a.data))))
  localStorage.setItem('trener.bledy', JSON.stringify([{ id: 'b1', partiaId: 'c0', data: '2026-12-18T12:00:00.000Z', fen: 'r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', uci: 'h5e5', san: 'Qxe5+', najlepszyRuch: 'h5f3', kara: 'c6e5', etykieta: 'grubyBlad', strata: 0.5 }]))
}, ruchy)
await s.reload()

await kliknij(/^Nauka/)
await s.getByRole('heading', { name: /Dzień A/ }).waitFor()
await s.locator('.kroki button:enabled').waitFor({ timeout: 90_000 })
assert.equal(await s.locator('.kroki button').count(), 1, 'otwarty jest tylko jeden krok')
await zdjecie('start')
await bezPrzewijania('plan')

// 1. powtórki: bez próby nie da się przejść dalej
await kliknij('Zacznij')
await s.locator('main[data-fen]').waitFor()
assert.equal(await s.getByRole('button', { name: 'Następny błąd' }).count(), 0)
// „Dlaczego?” przed rozwiązaniem: skutek i ruchy rywala na planszy, bez zdradzania lepszego ruchu
const przedDlaczego = await dane('fen')
await kliknij('Dlaczego?')
await s.locator('.dowod .wyjasnienie').waitFor()
assert.doesNotMatch(await s.locator('.dowod').innerText(), /Lepsze było/)
assert.equal(await s.locator('[data-square="e5"] [data-piece]').count(), 1)
await kliknij('Następny ruch')
await s.getByText('Tak to się toczy').waitFor()
await zdjecie('dlaczego')
await kliknij('Ukryj wyjaśnienie')
assert.equal(await dane('fen'), przedDlaczego)
await kliknij('Pokaż rozwiązanie')
await kliknij('Następny błąd')
await s.locator('main[data-krok="1"]').waitFor()
console.log('powtórki: OK')

// 2. co mi grozi: 10 pozycji, zawsze poprawna odpowiedź
await kliknij('Zacznij')
for (let i = 0; i < 10; i++) {
  await s.locator(`main[data-nr="${i}"][data-fen*="/"]`).waitFor({ timeout: 30_000 })
  const pola = (await dane('pola')).split(' ').filter(Boolean)
  if (pola.length) await s.locator(`[data-square="${pola[0]}"]`).click()
  else await kliknij('Nic mi nie grozi')
  await s.getByText('Dobrze.').waitFor()
  if (i === 0) await zdjecie('grozby')
  await s.locator('.werdykt button.glowny').click()
}
await s.locator('main[data-krok="2"]').waitFor()
assert.deepEqual((await nauka()).dni.at(-1).grozby, { ok: 10, razem: 10 })
console.log('co mi grozi: 10/10 zapisane')

// 3. otwarcia: dwa warianty odtworzone z podpowiedziami
await kliknij('Zacznij')
for (let i = 0; i < 2; i++) {
  await s.locator('main[data-tryb]').waitFor()
  if ((await dane('tryb')) === 'poznaj') await s.getByRole('radio', { name: 'Z pamięci' }).click()
  for (let j = 0; j < 80 && !(await s.locator('.werdykt .dobrze').count()); j++) {
    const n = await dane('nastepny')
    if (n && (await s.getByRole('button', { name: 'Podpowiedź' }).count())) { await kliknij('Podpowiedź'); await ruch(n) }
    await s.waitForTimeout(400)
  }
  if (i === 0) await zdjecie('otwarcie')
  await s.locator('.werdykt button.glowny').click()
}
await s.locator('main[data-krok="3"]').waitFor()
console.log('otwarcia: OK')

// 4. co tu zagrać: 5 pozycji; w pierwszej gramy ruch silnika
await kliknij('Zacznij')
for (let i = 0; i < 5; i++) {
  await s.locator(`main[data-nr="${i}"][data-najlepszy]:not([data-najlepszy=""])`).waitFor({ timeout: 90_000 })
  if (i === 0) {
    await kliknij('Trop')
    await ruch(await dane('najlepszy'))
    await s.getByText('Zaliczone.').waitFor({ timeout: 40_000 })
    await zdjecie('cotu')
  } else await kliknij('Pokaż ruch')
  try { await s.locator('.werdykt button.glowny').click({ timeout: 5000 }) } catch (e) {
    console.log(i, bledy)
    await zdjecie('awaria')
    console.log(i, await s.locator('main').innerText())
    throw e
  }
}
await s.locator('main[data-krok="4"]').waitFor()

// 5. końcówka: gramy ruchami Stockfisha z Node, aż aplikacja ogłosi wynik
const sf = spawn(process.execPath, ['node_modules/stockfish/bin/stockfish-19-lite-single.js'])
const linie = createInterface({ input: sf.stdout })
const najlepszy = (fen: string) => new Promise<string>((ok) => {
  const f = (l: string) => { if (l.startsWith('bestmove')) { linie.off('line', f); ok(l.split(' ')[1]) } }
  linie.on('line', f)
  sf.stdin.write(`position fen ${fen}\ngo movetime 700\n`)
})
await kliknij('Zacznij')
await s.locator('main[data-koncowka="skoczek-1"]').waitFor()
await s.getByText('Twój ruch.').waitFor({ timeout: 90_000 })
await zdjecie('koncowka')
await s.setViewportSize({ width: 390, height: 844 })
await s.screenshot({ path: 'testy/wyniki/plan-koncowka-telefon.png', fullPage: true })
await bezPrzewijania('końcówka na telefonie')
await s.setViewportSize({ width: 1280, height: 860 })
// podstawiony skoczek: ocena od razu, bot czeka, można cofnąć
const przed = await dane('fen')
await ruch('e4f6')
await kliknij('Pokaż dlaczego')
await s.locator('.dowod .wyjasnienie').waitFor()
assert.doesNotMatch(await s.locator('.dowod').innerText(), /Lepsze było/)
await kliknij('Następny ruch')
await s.getByText('Tak to się toczy').waitFor()
await kliknij('Pokaż lepszy ruch')
await s.getByText('Lepsze było').waitFor()
await zdjecie('koncowka-dlaczego')
await kliknij('Ukryj wyjaśnienie')
await kliknij('Cofnij i szukaj')
assert.equal(await dane('fen'), przed)
let ruchow = 0
for (; ruchow < 45 && !(await dane('wynik')); ruchow++) {
  const uci = await najlepszy(await dane('fen'))
  await ruch(uci)
  if (uci.length === 5) await s.getByRole('button', { name: /hetman/i }).click()
  await s.waitForFunction(() => { const d = document.querySelector('main')!.dataset; return d.wynik || d.ruchGracza === 'true' || document.body.innerText.includes('Cofnij i szukaj') }, undefined, { timeout: 60_000 })
  if (await s.getByRole('button', { name: 'Graj dalej' }).count()) await kliknij('Graj dalej')
  if (!(await dane('wynik'))) await s.locator('main[data-ruch-gracza="true"], main[data-wynik]:not([data-wynik=""])').waitFor({ timeout: 60_000 })
}
sf.kill()
await zdjecie('koncowka-wynik')
console.log('końcówka:', await dane('wynik'), 'po', ruchow, 'ruchach')
assert.equal(await dane('wynik'), 'udana')
assert.equal((await nauka()).koncowki['skoczek-1'].ok, 1)
await s.locator('.werdykt button.glowny').click()
await s.getByText('Plan na dziś zrobiony').waitFor()
await zdjecie('gotowe')
console.log('dzień A: skończony')

// jutro: dzień B (cofamy datę zapisanego dnia)
await s.evaluate(() => {
  const n = JSON.parse(localStorage.getItem('trener.nauka')!)
  n.dni[0].data = '2026-01-01'
  localStorage.setItem('trener.nauka', JSON.stringify(n))
})
await s.reload()
await kliknij(/^Nauka/)
await s.getByRole('heading', { name: /Dzień B/ }).waitFor()
await s.setViewportSize({ width: 390, height: 844 })
await s.screenshot({ path: 'testy/wyniki/plan-telefon.png', fullPage: true })
await bezPrzewijania('telefon')
await s.locator('.kroki button:enabled').waitFor({ timeout: 90_000 })
await kliknij('Zacznij')
await s.locator('main[data-tryb]').waitFor()
await bezPrzewijania('lekcja na telefonie')
await s.getByRole('radio', { name: 'Z pamięci' }).click()
for (let j = 0; j < 80 && !(await s.locator('.werdykt .dobrze').count()); j++) {
  const n = await dane('nastepny')
  if (n && (await s.getByRole('button', { name: 'Podpowiedź' }).count())) { await kliknij('Podpowiedź'); await ruch(n) }
  await s.waitForTimeout(400)
}
await s.locator('.werdykt button.glowny').click()
await s.locator('.kroki button:enabled').click()
await s.locator('.rutyna').waitFor()
await s.locator('main[data-ruch-gracza="true"]').waitFor({ timeout: 90_000 })
await s.screenshot({ path: 'testy/wyniki/plan-partia-telefon.png', fullPage: true })
await bezPrzewijania('partia na telefonie')
console.log('dzień B: partia z rutyną rusza')

assert.deepEqual(bledy, [], bledy.join('\n'))
console.log('OK')
await przegladarka.close()
await serwer.httpServer.close()
