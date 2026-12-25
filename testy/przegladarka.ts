// Cała aplikacja w prawdziwej przeglądarce (zainstalowany Edge lub Chrome), klikana po polach.
import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
import * as ort from 'onnxruntime-web/wasm'
import { Chess } from 'chess.js'
import { chromium } from 'playwright-core'
import { build, preview } from 'vite'
import { KURSY } from '../src/dane/debiuty.ts'
import { rozkladRuchow, wylosuj } from '../src/silniki/maia-bot.ts'

// wersja zbudowana, w osobnym katalogu, żeby nie ruszać działającej gry z dist/
// CZESC=biale|czarne|nauka|analiza|sprawdzian uruchamia tylko część, więc można puścić je równolegle
const CZESC = process.env.CZESC ?? 'wszystko'
const czesc = (n: string) => CZESC === 'wszystko' || CZESC === n
const budowa = { outDir: `testy/wyniki/dist-${CZESC}-${process.env.ZIARNO ?? 7}` }
await build({ build: budowa, logLevel: 'error' })
const serwer = await preview({ build: budowa, preview: { port: 0 }, logLevel: 'error' })
const adres = serwer.resolvedUrls!.local[0]
const przegladarka = await chromium.launch({ channel: process.env.KANAL ?? 'msedge' })
const strona = await przegladarka.newPage({ viewport: { width: 1280, height: 860 }, acceptDownloads: true })
const bledy: string[] = []
strona.on('console', (m) => { if (m.type() === 'error') bledy.push(m.text()) })
strona.on('pageerror', (e) => bledy.push(String(e)))
strona.on('requestfailed', (r) => bledy.push(`${r.url()} ${r.failure()?.errorText}`))
await mkdir('testy/wyniki', { recursive: true })

// "gracz" wybiera ruchy jak człowiek ok. 1000 chess.com, z tego samego modelu co bot
ort.env.wasm.numThreads = 1
const siec = await ort.InferenceSession.create(await readFile('public/maia3/maia3_simplified.onnx'))
const indeksy = JSON.parse(await readFile('public/maia3/all_moves_maia3.json', 'utf8'))
const ludzkiRuch = async (fen: string) => wylosuj(await rozkladRuchow(ort, siec, indeksy, fen, 1450, 1450), 0.98, los).uci

// liczy zagrane dźwięki
await strona.addInitScript(() => {
  const w = window as unknown as { dzwieki: number }
  w.dzwieki = 0
  const start = AudioScheduledSourceNode.prototype.start
  AudioScheduledSourceNode.prototype.start = function (t) { w.dzwieki++; return start.call(this, t) }
})
const dzwieki = () => strona.evaluate(() => (window as unknown as { dzwieki: number }).dzwieki)
const czekanie: number[] = [] // od ruchu gracza do ruchu bota

let ostatniRuch = ''
let powtorzone = 0
let ziarno = Number(process.env.ZIARNO ?? 7)
const los = () => (ziarno = (ziarno * 48271) % 2147483647) / 2147483647
const czasy: number[] = []
const uzyte = { cofnij: 0, dlaczego: 0, dalej: 0 }

const main = strona.locator('main')
const stan = () => main.evaluate((m) => ({ ...(m as HTMLElement).dataset }) as Record<string, string>)
const kliknij = (nazwa: string | RegExp) => strona.getByRole('button', { name: nazwa }).first().click()
const zdjecie = (n: string) => strona.screenshot({ animations: 'disabled', fullPage: n.startsWith('analiza-telefon'), path: `testy/wyniki/${n}${n === 'awaria' ? `-${CZESC}-${process.env.ZIARNO ?? 7}` : ''}.png` })
const pole = (p: string) => strona.locator(`[data-square="${p}"]`)
/** czeka, aż atrybut data-* elementu main spełni warunek */
const czekaj = (klucz: string, wartosc: string) =>
  strona.waitForFunction(([k, w]) => (document.querySelector('main') as HTMLElement | null)?.dataset[k] === w, [klucz, wartosc] as const, { timeout: 30_000 })
const czekajNaOcene = () => strona.waitForFunction(() => !document.body.textContent!.includes('Oceniam'), null, { timeout: 30_000 })
const strzalki = () => strona.locator('.plansza svg marker').count()

async function ruch(uci: string) {
  await pole(uci.slice(0, 2)).click()
  await pole(uci.slice(2, 4)).click()
  if (uci[4]) await kliknij({ q: 'Hetman', r: 'Wieża', b: 'Goniec', n: 'Skoczek' }[uci[4] as 'q']!)
}
const losowyRuch = (fen: string) => {
  const ruchy = new Chess(fen).moves({ verbose: true })
  const m = ruchy[Math.floor(los() * ruchy.length)]
  return m ? m.from + m.to + (m.promotion ? 'q' : '') : null
}
/** przeciągnięcie figury myszą, jak robi to człowiek */
async function przeciagnij(z: string, na: string) {
  const a = (await pole(z).boundingBox())!
  const b = (await pole(na).boundingBox())!
  await strona.mouse.move(a.x + a.width / 2, a.y + a.height / 2)
  await strona.mouse.down()
  await strona.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 8 })
  await strona.mouse.up()
  await strona.waitForTimeout(80) // dnd-kit pomija kliknięcia przez 50 ms po upuszczeniu; człowiek tak szybko nie klika
}
async function prawyPrzeciagnij(z: string, na: string) {
  const a = (await pole(z).boundingBox())!
  const b = (await pole(na).boundingBox())!
  await strona.mouse.move(a.x + a.width / 2, a.y + a.height / 2)
  await strona.mouse.down({ button: 'right' })
  await strona.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 5 })
  await strona.mouse.up({ button: 'right' })
}

async function doMenu() {
  // szeroki ekran ma pasek działów, wąski przycisk Menu
  if (await strona.locator('.boczny').isVisible()) await strona.locator('.boczny').getByRole('button', { name: 'Graj' }).click()
  else await strona.locator('.wstecz').click()
  await strona.getByRole('heading', { name: 'Trener szachowy' }).waitFor()
}

/** "Pokaż dlaczego": strzałki pokazują się same, gramy za obie strony, partia bez zmian. */
async function analiza() {
  const ruchyPartii = (await stan()).ruchy
  await kliknij('Pokaż dlaczego')
  for (const nr of [1, 2]) {
    if (new Chess((await stan()).fen).isGameOver()) break
    await strona.locator('[data-wskazowka="najlepszy"]').waitFor({ timeout: 30_000 })
    await strona.getByText('Ludzie najczęściej grają').waitFor({ timeout: 30_000 })
    if (!uzyte.dlaczego && nr === 1) await zdjecie('dlaczego')
    await ruch(losowyRuch((await stan()).fen)!)
    await czekaj('analiza', String(nr))
    await czekajNaOcene()
    await strona.locator('.werdykt .ocena').waitFor()
  }
  await kliknij('Cofnij w analizie')
  await kliknij('Pokaż lepszy ruch')
  await strona.getByText('Lepsze było').waitFor()
  await kliknij('Graj dalej')
  assert.equal((await stan()).ruchy, ruchyPartii, 'analiza zmieniła partię')
}

async function ustawienia() {
  await strona.locator('button:text-is("Zagraj"):enabled').waitFor({ timeout: 60_000 }) // najpierw model, potem przeładowanie
  await kliknij('Ustawienia')
  await strona.getByRole('radio', { name: 'Spokojne' }).click()
  await strona.getByRole('radio', { name: 'Niebieska' }).click()
  await zdjecie('ustawienia')
  await strona.reload()
  await kliknij('Ustawienia')
  assert.equal(await strona.getByRole('radio', { name: 'Niebieska' }).getAttribute('aria-checked'), 'true', 'ustawienia się nie zapisały')
  await strona.getByRole('radio', { name: 'Zielona' }).click()
  await kliknij('Gotowe')
}

/** Dwa zaplanowane ruchy: przeciągnięciem i kliknięciem, potem kasowanie prawym przyciskiem. */
async function premove() {
  // błąd w premovie słusznie zatrzymałby partię, a tu sprawdzamy samo planowanie
  await kliknij('Ustawienia')
  await strona.getByRole('switch', { name: 'Zatrzymuj po błędzie' }).click()
  await kliknij('Gotowe')
  await strona.getByRole('radio', { name: 'Bez zegara' }).click()
  await strona.getByRole('radio', { name: 'Białe' }).click()
  await strona.getByRole('button', { name: 'Zagraj' }).click({ timeout: 60_000 })
  await czekaj('ruchGracza', 'true')
  await przeciagnij('e2', 'e4')
  await przeciagnij('g1', 'f3')
  await ruch('a2a3')
  await strona.getByText('Zaplanowane ruchy: 2').waitFor()
  await zdjecie('premove')
  await strona.waitForFunction(() => Number((document.querySelector('main') as HTMLElement).dataset.ruchy) >= 5, null, { timeout: 60_000 })
  const lista = await strona.locator('.ruchy').innerText()
  assert.ok(lista.includes('Nf3') && lista.includes('a3'), 'premove się nie wykonał: ' + lista)
  await przeciagnij('b1', 'c3')
  if (await strona.getByText('Zaplanowane ruchy').count()) {
    await pole('h5').click({ button: 'right' })
    await strona.getByText('Zaplanowane ruchy').waitFor({ state: 'detached' })
  }
  console.log('premove: przeciąganie, klikanie i kasowanie działają')
  await doMenu()
}

/** Podsumowanie po partii: Elo, lista lepszych ruchów, przegląd strzałkami. */
async function podsumowanie(kolor: string) {
  await strona.locator('.podsumowanie').waitFor()
  const start = Date.now()
  await strona.waitForFunction(() => (document.querySelector('.podsumowanie') as HTMLElement).dataset.elo !== '', null, { timeout: 180_000 })
  const elo = await strona.locator('.podsumowanie').getAttribute('data-elo')
  console.log(`podsumowanie: Elo ${elo} (skala Lichess), liczone ${((Date.now() - start) / 1000).toFixed(1)} s`)
  await zdjecie(`koniec-${kolor}`)
}

const od = () => stan().then((s) => Number(s.od))
const strzalka = (nazwa: string) => strona.getByRole('button', { name: nazwa, exact: true }).click()

/** Analiza po partii: podsumowanie obu stron, przewijanie, własne warianty, bot i ponowna próba. */
async function przeglad(kolor: string) {
  await kliknij('Analiza partii')
  await czekaj('widok', 'bilans')
  const start = Date.now()
  await strona.waitForFunction(() => (document.querySelector('main.przeglad') as HTMLElement).dataset.zostalo === '0', null, { timeout: 240_000 })
  await strona.locator('.bilans[data-elo=gotowe]').waitFor({ timeout: 120_000 })
  console.log(`analiza: policzona w ${((Date.now() - start) / 1000).toFixed(1)} s`)
  await zdjecie(`analiza-bilans-${kolor}`)
  const ile = JSON.parse(await strona.evaluate(() => localStorage.getItem('trener.partie')!))[0].ruchy.length
  const suma = await strona.locator('.bilans tr[data-etykieta] td:nth-of-type(1), .bilans tr[data-etykieta] td:nth-of-type(3)').allInnerTexts()
  assert.equal(suma.reduce((a, b) => a + Number(b || 0), 0), ile, 'liczby w tabeli nie sumują się do liczby ruchów')

  await kliknij('Rozpocznij przegląd')
  assert.equal(await od(), 0)
  await strzalka('Następny ruch')
  await strona.keyboard.press('ArrowRight')
  assert.equal(await od(), 2, 'strzałki nie przewijają')
  await strzalka('Poprzedni ruch')
  assert.equal(await od(), 1)
  await strzalka('Na koniec')
  assert.equal(await od(), ile)
  await strona.keyboard.press('ArrowUp')
  assert.equal(await od(), 0)
  await strzalka('Odtwarzaj')
  await strona.waitForFunction(() => Number((document.querySelector('main') as HTMLElement).dataset.od) >= 2, null, { timeout: 10_000 })
  await strzalka('Zatrzymaj')

  // linie silnika i własny wariant: dwa ruchy, cofnięcie, przywrócenie
  await strzalka('Na początek')
  await strzalka('Następny ruch')
  await strona.locator('.linie button').nth(2).waitFor({ timeout: 30_000 })
  await zdjecie(`analiza-ruch-${kolor}`)
  for (const k of [1, 2]) {
    const s = await stan()
    const g = new Chess(s.fen)
    const partyjny = await strona.evaluate((n) => JSON.parse(localStorage.getItem('trener.partie')!)[0].ruchy[n]?.uci, Number(s.od))
    const m = g.moves({ verbose: true }).find((x) => !x.promotion && (k > 1 || x.from + x.to !== partyjny))!
    await ruch(m.from + m.to)
    await czekaj('wariant', String(k))
  }
  await strona.locator('.wariant button .znaczek').nth(1).waitFor({ timeout: 30_000 })
  await strona.locator('.dymek .ocena .znaczek').waitFor()
  const fen = (await stan()).fen
  await zdjecie(`analiza-wariant-${kolor}`)
  await strona.keyboard.press('ArrowLeft')
  await strona.keyboard.press('ArrowLeft')
  await czekaj('wariant', '0')
  await strona.keyboard.press('ArrowRight')
  await strona.keyboard.press('ArrowRight')
  await czekaj('fen', fen)
  await kliknij('Wróć do partii')
  assert.equal(await strona.locator('.wariant').count(), 0)

  // bot odpowiada w wariancie
  await strona.getByRole('switch', { name: /Bot odpowiada/ }).click()
  const g = new Chess((await stan()).fen)
  const dalszy = await strona.evaluate((n) => JSON.parse(localStorage.getItem('trener.partie')!)[0].ruchy[n]?.uci, await od())
  const m = g.moves({ verbose: true }).find((x) => !x.promotion && x.from + x.to !== dalszy)!
  await ruch(m.from + m.to)
  await czekaj('wariant', '2')
  await strona.getByRole('switch', { name: /Bot odpowiada/ }).click()
  // po kliknięciu przełącznika strzałki klawiatury dalej przewijają
  await strona.keyboard.press('ArrowLeft')
  await czekaj('wariant', '1')
  await kliknij('Wróć do partii')

  // ważne ruchy i ponowna próba
  await strzalka('Na początek')
  const wazny = strona.getByRole('button', { name: 'Następny ważny ruch' })
  let proby = 0
  for (let n = 0; n < 40 && (await wazny.isEnabled()); n++) {
    await wazny.click()
    const probuj = strona.getByRole('button', { name: 'Spróbuj jeszcze raz' })
    if (!proby && (await probuj.count())) {
      await probuj.click()
      await czekaj('widok', 'proba')
      await kliknij('Pokaż rozwiązanie')
      const uci = await strona.evaluate((n) => { const p = JSON.parse(localStorage.getItem('trener.partie')!)[0]; return (p.ruchy[n].ocena ?? p.analiza[n]).najlepszyRuch as string }, await od())
      await ruch(uci)
      await strona.getByText('To ten ruch.').waitFor({ timeout: 30_000 })
      await zdjecie(`analiza-proba-${kolor}`)
      await kliknij('Wróć do partii')
      proby++
    }
  }
  console.log(`analiza: przewijanie, wariant, bot i ważne ruchy działają (ponownych prób: ${proby})`)

  // wykres i obrót planszy
  await strona.locator('.wykres').click({ position: { x: 3, y: 30 } })
  assert.equal(await od(), 0, 'klik w wykres nie przenosi')
  await kliknij('Obróć planszę')
  await kliknij('Obróć planszę')
  await strona.setViewportSize({ width: 390, height: 800 })
  await strona.waitForTimeout(700) // plansza dopasowuje figury do nowego rozmiaru
  await zdjecie(`analiza-telefon-${kolor}`)
  assert.ok(await strona.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'analiza nie mieści się na telefonie')
  await strona.setViewportSize({ width: 1280, height: 860 })
  // gra z oglądanej pozycji
  await strzalka('Następny ruch')
  await kliknij('Zagraj stąd z botem')
  await strona.locator('main.gra').waitFor()
  await czekaj('ruchGracza', 'true')
  await doMenu()
}

/** Bot z resztką czasu przekracza limit i przegrywa, bo nie rusza szybciej niż człowiek. */
async function botNaCzas() {
  await strona.evaluate(() => {
    const partia = { id: 'czas', data: new Date().toISOString(), kolorGracza: 'w', eloBota: 1450, ruchy: [{ uci: 'e2e4', san: 'e4' }, { uci: 'e7e5', san: 'e5' }], zegar: { minuty: 1, dodatek: 0, w: 30_000, b: 150 } }
    localStorage.setItem('trener.partie', JSON.stringify([partia]))
  })
  await strona.reload()
  await strona.getByRole('button', { name: /Wznów przerwaną partię/ }).click({ timeout: 60_000 })
  await czekaj('ruchGracza', 'true')
  await ruch('g1f3')
  await strona.waitForFunction(() => (document.querySelector('main') as HTMLElement).dataset.koniec === 'czas', null, { timeout: 30_000 })
  assert.equal((await stan()).ruchy, '3', 'bot zagrał mimo braku czasu')
  await doMenu()
  console.log('bot przegrywa na czas: działa')
}

/** Swobodna tablica z menu i motywy strony. */
async function tablicaIMotywy() {
  await strona.locator('.boczny').getByRole('button', { name: 'Analiza' }).click()
  await czekaj('widok', 'ruchy')
  await ruch('e2e4')
  await ruch('e7e5')
  await ruch('g1f3')
  await czekaj('wariant', '3')
  await strona.locator('.wariant .znaczek').nth(2).waitFor({ timeout: 30_000 })
  await strona.keyboard.press('ArrowLeft')
  await czekaj('wariant', '2')
  await ruch('b1c3')
  await czekaj('wariant', '3')
  assert.equal(await strona.locator('.wariant button').count(), 3, 'nowy ruch nie zastąpił starego')
  await strona.locator('.linie button').first().click()
  await czekaj('wariant', '4')
  await zdjecie('tablica')
  await kliknij('Ustawienia')
  for (const nazwa of ['Jasny', 'Granat', 'Drewno', 'Ciemny']) {
    await strona.getByRole('radio', { name: nazwa }).click()
    assert.equal(await strona.evaluate(() => document.documentElement.dataset.motyw), nazwa.toLowerCase())
    if (nazwa === 'Jasny') await zdjecie('ustawienia-motywy')
    await kliknij('Gotowe')
    await zdjecie(`motyw-${nazwa.toLowerCase()}`)
    await kliknij('Ustawienia')
  }
  await strona.getByRole('radio', { name: 'Jasny' }).click()
  await kliknij('Gotowe')
  await doMenu()
  await zdjecie('menu-jasny')
  await kliknij('Ustawienia')
  await strona.getByRole('radio', { name: 'Ciemny' }).click()
  await kliknij('Gotowe')
  console.log('tablica analizy i motywy: działają')
}

/** @param poddaj po tylu ruchach gracz się poddaje; bez tego gramy do końca */
async function partia(kolor: string, tempo: string, tempoBota: string, debiut: string[] = [], poddaj = Infinity) {
  await kliknij('Ustawienia')
  await strona.getByRole('radio', { name: tempoBota }).click()
  await kliknij('Gotowe')
  await strona.getByRole('radio', { name: tempo, exact: true }).click()
  await strona.getByRole('radio', { name: kolor }).click()
  await strona.getByRole('button', { name: 'Zagraj' }).click({ timeout: 60_000 })
  let ruchow = 0
  let proby = 0
  const prognozy: string[] = []
  let zdjecieLicznika = false
  for (;;) {
    await strona.waitForFunction(() => {
      const m = document.querySelector('main.gra') as HTMLElement | null
      return m && (m.dataset.ruchGracza === 'true' || m.dataset.widok !== 'gra' || (m.dataset.koniec && !document.body.textContent!.includes('Oceniam')))
    }, null, { timeout: 40_000 })
    const s = await stan()

    if (s.widok === 'czeka') {
      const opcja = proby++ % 3
      if (opcja === 0 && !debiut.length) {
        await kliknij('Cofnij i szukaj')
        await strona.waitForFunction((n) => Number((document.querySelector('main') as HTMLElement).dataset.ruchy) < n, Number(s.ruchy))
        uzyte.cofnij++
      } else if (opcja === 1 && !debiut.length) {
        await analiza()
        uzyte.dlaczego++
      } else {
        await kliknij('Graj dalej')
        uzyte.dalej++
      }
      continue
    }
    if (s.koniec) break
    if (ruchow >= poddaj) { await kliknij('Poddaję'); await kliknij('Na pewno?'); continue }

    const zaplanowany = debiut.shift()
    const uci = zaplanowany ?? await ludzkiRuch(s.fen)
    const slyszane = await dzwieki()
    const chwila = Date.now()
    ostatniRuch = `${s.fen} ${uci} ${ruchow % 2 ? 'przeciągnięcie' : 'klik'}`
    // człowiek potrzebuje chwili na reakcję; przeciągnięcie w trakcie 180 ms animacji ruchu bota bywa nieprzyjęte
  await strona.waitForTimeout(200)
  if (ruchow % 2 && !uci[4]) await przeciagnij(uci.slice(0, 2), uci.slice(2, 4))
    else await ruch(uci)
    const wykonany = (ms: number) => strona.waitForFunction((n) => Number((document.querySelector('main') as HTMLElement).dataset.ruchy) > n, Number(s.ruchy), { timeout: ms })
    try { await wykonany(3000) } catch {
      // człowiek też by powtórzył; liczymy, jak często to się zdarza
      powtorzone++
      console.log('ruch nie zadziałał za pierwszym razem:', ostatniRuch)
      await ruch(uci)
      await wykonany(10_000)
    }
    await czekajNaOcene()
    czasy.push(Number((await stan()).czas))
    assert.ok((await dzwieki()) > slyszane, 'ruch bez dźwięku')
    if ((await stan()).widok === 'gra' && !(await stan()).koniec) {
      await strona.waitForFunction((n) => { const d = (document.querySelector('main') as HTMLElement).dataset; return Number(d.ruchy) >= n || d.koniec }, Number(s.ruchy) + 2, { timeout: 40_000 })
      czekanie.push(Date.now() - chwila)
    }
    const licznik = strona.locator('.elo-zywe')
    if (await licznik.count()) {
      const elo = await licznik.getAttribute('data-elo')
      if (elo && elo !== prognozy.at(-1)) prognozy.push(elo)
      if (elo && prognozy.length === 1 && !zdjecieLicznika) {
        zdjecieLicznika = true
        await zdjecie(`licznik-${kolor}`)
        await strona.setViewportSize({ width: 390, height: 800 })
        await zdjecie('licznik-telefon')
        assert.ok(await strona.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'licznik nie mieści się na telefonie')
        await strona.setViewportSize({ width: 1280, height: 860 })
      }
    }
    if (zaplanowany === 'e1h1') await strona.locator('.ruchy').getByText('O-O').first().waitFor()
    ruchow++

    if (ruchow === 2 && kolor === 'Białe') {
      // podpowiedź, strzałka rysowana prawym przyciskiem, wyjście i wznowienie, cofnięcie
      await strona.waitForFunction(() => { const d = (document.querySelector('main') as HTMLElement).dataset; return d.ruchGracza === 'true' || d.widok !== 'gra' }, null, { timeout: 30_000 })
      if ((await stan()).widok !== 'gra') await kliknij('Graj dalej')
      await czekaj('ruchGracza', 'true')
      await kliknij('Wskazówka')
      await strona.locator('.wskazowka').getByText('Zagraj').waitFor()
      const przed = await strzalki()
      await prawyPrzeciagnij('a2', 'a4')
      await strona.waitForTimeout(300)
      assert.ok((await strzalki()) > przed, 'strzałka prawym przyciskiem się nie narysowała')
      await zdjecie('partia')
      const ile = (await stan()).ruchy
      await doMenu()
      await kliknij(/Wznów przerwaną partię/)
      await czekaj('ruchy', ile)
      await czekaj('ruchGracza', 'true')
      await kliknij('Cofnij ruch')
      await czekaj('ruchy', String(Number(ile) - 2))
      debiut.unshift(uci) // cofnięty ruch gramy jeszcze raz
      console.log('podpowiedź, strzałki, wznowienie i cofanie: działa')
    }
    assert.ok(ruchow < 250, 'partia się nie kończy')
  }

  const s = await stan()
  const zegarBota = await strona.evaluate(() => { const p = JSON.parse(localStorage.getItem('trener.partie')!)[0]; return { ...p.zegar, bot: p.zegar[p.kolorGracza === 'w' ? 'b' : 'w'], ruchow: Math.floor(p.ruchy.length / 2) } })
  const zuzyte = (zegarBota.minuty * 60_000 + zegarBota.ruchow * zegarBota.dodatek * 1000 - zegarBota.bot) / 1000
  console.log(`bot zużył ${zuzyte.toFixed(0)} s czasu na ${zegarBota.ruchow} ruchów`)
  assert.ok(zuzyte > zegarBota.ruchow * 0.4, 'zegar bota prawie nie chodzi')
  await podsumowanie(kolor)
  console.log('prognoza Elo w trakcie partii:', prognozy.join(', ') || 'brak')
  assert.ok(prognozy.length, 'licznik Elo nie pokazał prognozy')
  const [pobranie] = await Promise.all([strona.waitForEvent('download'), kliknij('PGN')])
  const gra = new Chess()
  gra.loadPgn(await readFile(await pobranie.path(), 'utf8'))
  assert.equal(gra.history().length, Number(s.ruchy), 'PGN ma inną liczbę półruchów')
  console.log(`${kolor} ${tempo}: koniec (${s.koniec}), ${s.ruchy} półruchów`)
  await przeglad(kolor) // kończy w menu
  await strona.locator('.poziom[data-elo]:not([data-elo=""])').waitFor()
}

/** Partia bez podpowiedzi: żadnych ocen w trakcie, a po niej oceny, błędy z wyjaśnieniem i zadania na ten sam motyw. */
async function sprawdzian() {
  await strona.getByRole('radio', { name: 'Bez podpowiedzi' }).click()
  await strona.getByRole('radio', { name: 'Bez zegara' }).click()
  await kliknij('Zagraj')
  await strona.getByText('Oceny zobaczysz po partii').waitFor()
  for (let n = 0; n < 16; n++) {
    await strona.waitForFunction(() => { const d = (document.querySelector('main') as HTMLElement).dataset; return d.ruchGracza === 'true' || d.koniec }, null, { timeout: 40_000 })
    const s = await stan()
    if (s.koniec) break
    await ruch(await ludzkiRuch(s.fen))
    await strona.waitForFunction((k) => Number((document.querySelector('main') as HTMLElement).dataset.ruchy) > k, Number(s.ruchy), { timeout: 10_000 })
    assert.equal(await strona.locator('.gra .znaczek, .gra .pasek, .gra .elo-zywe').count(), 0, 'ocena widoczna w partii bez podpowiedzi')
    assert.equal(await strona.getByRole('button', { name: /Cofnij ruch|Wskazówka/ }).count(), 0, 'pomoc widoczna w partii bez podpowiedzi')
  }
  await zdjecie('sprawdzian')
  if (!(await stan()).koniec) { await kliknij('Poddaję'); await kliknij('Na pewno?') }
  // wyjście w trakcie oceniania: reszta liczy się na stronie głównej
  await strona.getByText('Oceniam Twoje ruchy').waitFor()
  await zdjecie('sprawdzian-ocenianie')
  await strona.waitForTimeout(6000)
  await kliknij('Wyjdź do menu')
  await strona.waitForFunction(() => { const p = JSON.parse(localStorage.getItem('trener.partie')!)[0]; return p.ruchy.every((r: { ocena?: unknown }, i: number) => i % 2 === 1 || r.ocena) }, null, { timeout: 120_000 })
  const bledow = await strona.evaluate(() => JSON.parse(localStorage.getItem('trener.bledy') ?? '[]').length)
  console.log('partia bez podpowiedzi: błędów do powtórek', bledow)
  assert.ok(bledow, 'żaden ruch nie trafił do błędów')
  await kliknij(/Moje błędy/)
  for (let i = 0; i < Math.min(bledow, 4); i++) {
    const n = await rozwiazPuzzle()
    console.log(`  puzzle: ${n} ruchów |`, (await strona.locator('.werdykt').innerText()).replace(/\s+/g, ' '))
    await strona.locator('.wyjasnienie').first().waitFor()
    await zdjecie(`wyjasnienie-${i}`)
    const cwicz = strona.getByRole('button', { name: /^Zadania: / })
    if (i === Math.min(bledow, 4) - 1 && await cwicz.count()) {
      await cwicz.click()
      await strona.getByText('Ćwiczysz motyw').waitFor()
      await czekaj('krok', '1')
      await zdjecie('zadania-motyw')
      await kliknij('Wróć do błędów')
    } else await kliknij('Następny błąd')
  }
  await kliknij(/^Zadania/)
  await czekaj('krok', '1')
  await zdjecie('zadania-pod-bledy')
  await strona.setViewportSize({ width: 390, height: 800 })
  await zdjecie('zadania-telefon')
  assert.ok(await strona.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'zadania: przewijanie w poziomie')
  await strona.setViewportSize({ width: 1280, height: 860 })
  await doMenu()
  await strona.getByRole('radio', { name: 'Ocena na żywo' }).click()
}

async function zadania() {
  await kliknij(/Zadania/)
  for (let n = 0; n < 4; n++) {
    await czekaj('krok', '1')
    const s = await stan()
    const ruchy = s.ruchy.split(' ')
    const fen = () => {
      const g = new Chess(s.zadanie)
      return (ile: number) => { for (const u of ruchy.slice(0, ile)) g.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); return g }
    }
    if (n === 0) {
      // najpierw błąd: ruch inny niż rozwiązanie i nie mat
      const g = fen()(1)
      const zly = g.moves({ verbose: true }).find((m) => m.from + m.to !== ruchy[1].slice(0, 4) && !m.san.endsWith('#') && !m.promotion)!
      await ruch(zly.from + zly.to)
      await czekaj('status', 'zle')
    }
    if (n === 3) {
      await kliknij('Pokaż rozwiązanie')
      await czekaj('status', 'porazka')
      await zdjecie('zadanie')
    } else {
      for (let i = 1; i < ruchy.length; i += 2) {
        await czekaj('krok', String(i))
        await ruch(ruchy[i])
      }
      await czekaj('status', 'udane')
    }
    await kliknij('Następne zadanie')
  }
  const z = await strona.evaluate(() => JSON.parse(localStorage.getItem('trener.zadania')!))
  assert.equal(z.rozwiazane, 4)
  assert.equal(z.udane, 2)
  console.log(`zadania: działa (ranking ${Math.round(z.rating)})`)
  await doMenu()
}

async function debiuty() {
  await kliknij(/Debiuty/)
  await zdjecie('debiuty')
  const kurs = KURSY[0]
  const w = kurs.warianty[0]
  await strona.locator('details.kurs', { hasText: kurs.nazwa }).first().locator('summary').click()
  await kliknij(new RegExp(w.nazwa))
  await strona.getByText('Tu ludzie na Twoim poziomie grają').waitFor({ timeout: 30_000 })
  await zdjecie('lekcja')
  const gra = new Chess()
  const linia = w.ruchy.map(([san]) => { const m = gra.move(san); return m.from + m.to })
  // klikamy tylko swoje ruchy, rywal odpowiada sam
  for (let i = 0; i < linia.length; i++) {
    if ((i % 2 === 0) === (kurs.kolor === 'w')) { await czekaj('krok', String(i)); await kliknij('Dalej') }
  }
  await czekaj('krok', String(linia.length))
  await kliknij('Odtwórz z pamięci')
  for (let i = 0; i < linia.length; i += 2) {
    await czekaj('krok', String(i))
    await ruch(linia[i])
  }
  await strona.getByText('Cały wariant bez pomyłki').waitFor({ timeout: 30_000 })
  await kliknij('Graj dalej z botem')
  await czekaj('ruchy', String(linia.length))
  console.log('debiuty: nauka, odtworzenie i gra z pozycji działają')
  await doMenu()

  // baza: szukanie po polsku, linia z bazy, zmiana strony
  await kliknij(/Debiuty/)
  await strona.getByRole('radio', { name: 'Cała baza' }).click()
  await strona.locator('.baza').getByRole('radio', { name: 'Gambity' }).click()
  await strona.getByRole('searchbox').fill('gambit królewski')
  await strona.locator('.baza .grupa button', { hasText: "King's Gambit" }).first().waitFor()
  await zdjecie('baza')
  await strona.locator('.baza .grupa button').first().click()
  await strona.getByRole('radio', { name: 'Uczę się czarnymi' }).click()
  await strona.getByText('Ocena silnika na końcu linii').waitFor()
  await zdjecie('baza-lekcja')
  await czekaj('krok', '1') // białe ruszają same
  await kliknij('Dalej')
  await czekaj('krok', '2')
  await kliknij('Lista debiutów')
  assert.equal(await strona.getByRole('searchbox').inputValue(), 'gambit królewski', 'wyszukiwanie znika po powrocie')
  console.log('baza debiutów: szukanie i lekcja działają')
  await doMenu()
}

/** Gra w puzzle ruchami silnika do końca; zwraca liczbę ruchów gracza. */
async function rozwiazPuzzle() {
  for (let n = 0; ; n++) {
    await strona.waitForFunction(() => { const d = (document.querySelector('main') as HTMLElement).dataset; return d.koniec === '1' || (!!d.najlepszy && Number(d.krok) % 2 === 0) }, null, { timeout: 30_000 })
    const s = await stan()
    if (s.koniec) return n
    assert.ok(n < 5, 'puzzle dłuższe niż 5 ruchów')
    await ruch(s.najlepszy)
    await strona.waitForFunction((k) => (document.querySelector('main') as HTMLElement).dataset.krok !== k, s.krok, { timeout: 30_000 })
  }
}

async function poprawaBledu() {
  await kliknij(/Moje błędy/)
  const ruchow = await rozwiazPuzzle()
  console.log('mini puzzle: ruchów gracza', ruchow)
  await zdjecie('blad')
  await kliknij('Następny błąd')
  console.log('poprawianie błędów: działa')
  await doMenu()
}

/** Partia z wczesnym zejściem z teorii: informacja w analizie, karta w powtórkach, przycisk Wstecz. */
async function teoriaPoPartii() {
  await strona.locator('button:text-is("Zagraj"):enabled').waitFor({ timeout: 60_000 }) // przeładowanie przerwałoby pobieranie modelu
  const gra = new Chess()
  const ocena = { etykieta: 'dobry', strata: 0.04, eNajlepszy: 0.5, eZagrany: 0.46, najlepszyRuch: 'f1b5', kara: null, dlaBialych: { cp: 0 } }
  const ruchy = 'e4 e5 Nf3 Nc6 Rg1 Nf6'.split(' ').map((san, i) => { const m = gra.move(san); return { uci: m.from + m.to, san: m.san, ...(i % 2 ? {} : { ocena }) } })
  await strona.evaluate((p) => localStorage.setItem('trener.partie', JSON.stringify([p, ...JSON.parse(localStorage.getItem('trener.partie') ?? '[]')])),
    { id: 'teoria', data: new Date().toISOString(), kolorGracza: 'w', eloBota: 1450, ruchy, poddana: 'b', elo: null })
  await strona.reload()
  await strona.locator('.partia').first().click({ timeout: 60_000 })
  await strona.locator('.teoria[data-kto="gracz"][data-nr="4"]').waitFor({ timeout: 90_000 })
  await strona.getByText('Dodane do powtórek').waitFor()
  await zdjecie('teoria')
  await kliknij('Pokaż na planszy')
  await strona.getByText('Teraz w teorii gra się').waitFor()
  assert.ok(await strzalki(), 'brak strzałki z ruchem z teorii')
  await strona.goBack() // Wstecz wraca do menu, nie zamyka aplikacji
  await strona.getByRole('heading', { name: 'Trener szachowy' }).waitFor()
  await kliknij(/Moje błędy/)
  await strona.getByText('Znajdź ruch z teorii').waitFor()
  await zdjecie('teoria-powtorka')
  await ruch((await stan()).najlepszy)
  await strona.waitForFunction(() => Number((document.querySelector('main') as HTMLElement).dataset.krok) > 0, null, { timeout: 30_000 }) // ruch z teorii przyjęty; dalej puzzle trwa albo kończy się w spokojnej pozycji
  await rozwiazPuzzle()
  await kliknij('Następny błąd')
  await doMenu()
  console.log('teoria po partii, powtórka i przycisk Wstecz: działa')
}

try {
  await strona.goto(adres)
  await strona.getByRole('heading', { name: 'Trener szachowy' }).waitFor()
  await zdjecie('menu')
  await strona.locator('.boczny .logo').click()
  await strona.getByRole('heading', { name: 'Start', exact: true }).waitFor()
  await zdjecie('start')
  await strona.locator('.karta-startu', { hasText: 'Debiuty' }).click()
  await strona.getByRole('radio', { name: 'Cała baza' }).waitFor()
  await doMenu()
  await strona.setViewportSize({ width: 390, height: 800 })
  await strona.locator('.na-start').click()
  await zdjecie('start-telefon')
  assert.ok(await strona.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'start: przewijanie w poziomie')
  await strona.locator('.karta-startu', { hasText: 'Zagraj z botem' }).click()
  await strona.getByRole('heading', { name: 'Trener szachowy' }).waitFor()
  await strona.setViewportSize({ width: 1280, height: 860 })
  await ustawienia()
  if (czesc('nauka')) await premove()
  if (czesc('sprawdzian')) await sprawdzian()
  if (czesc('biale')) await partia('Białe', '5 + 5', 'Spokojne', ['g1f3', 'g2g3', 'f1g2', 'e1h1'], 14)
  if (czesc('czarne')) await partia('Czarne', '3 + 2', 'Szybkie', [], 25)
  if (uzyte.cofnij + uzyte.dlaczego + uzyte.dalej) await poprawaBledu()
  if (czesc('nauka')) { await zadania(); await debiuty() }
  if (czesc('analiza')) { await teoriaPoPartii(); await tablicaIMotywy(); await botNaCzas() }
  await strona.reload()
  await strona.getByText('Ostatnie partie').waitFor()
  await strona.setViewportSize({ width: 390, height: 800 })
  await zdjecie('menu-telefon')
  assert.ok(await strona.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'przewijanie w poziomie na telefonie')

  czasy.sort((a, b) => a - b)
  console.log(`Oceny: ${czasy.length}, mediana ${czasy[czasy.length >> 1]} ms, maks. ${czasy.at(-1)} ms`)
  czekanie.sort((a, b) => a - b)
  console.log(`Czekanie na bota (z oceną): mediana ${czekanie[czekanie.length >> 1]} ms, maks. ${czekanie.at(-1)} ms`)
  console.log('Ruchy powtórzone:', powtorzone)
  assert.ok(powtorzone <= 1, 'plansza gubi ruchy')
  console.log('Po błędzie:', uzyte)
  console.log('Błędy w konsoli:', bledy)
  assert.deepEqual(bledy, [])
  if (czekanie.length) assert.ok(czekanie.at(-1)! < 10_500, 'czekanie na bota ponad 10 s')
  if (czasy.length) assert.ok(czasy.at(-1)! < 3500, 'ocena trwała 3,5 s lub dłużej')
  console.log('OK')
} catch (e) {
  console.error('Ostatni ruch:', ostatniRuch)
  await zdjecie('awaria')
  console.error('Błędy w konsoli:', bledy)
  throw e
} finally {
  await przegladarka.close()
  await serwer.close()
}
