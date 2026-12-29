import * as ort from 'onnxruntime-web/wasm'
import { rozkladZPartii, type RuchyLudzi } from '../logika/debiutBota'
import { logSzanse, odciecie, rozkladRuchow, wylosuj } from './maia-bot'

ort.env.wasm.numThreads = 1
ort.env.wasm.wasmPaths = { wasm: new URL(`${import.meta.env.BASE_URL}ort/ort-wasm-simd-threaded.wasm`, self.location.origin).href }

// Model ma ok. 45 MB, więc trzymamy go w pamięci przeglądarki: kolejne wejścia i publikacje go nie pobierają.
// Nowy model = nowa nazwa pamięci.
const PAMIEC = 'maia3-v1'
const ROZMIAR = 45_683_801 // tylko do paska postępu
const BLAD = 'Nie udało się pobrać bota. Sprawdź połączenie i odśwież stronę.'

/** Plik modelu z pamięci albo z sieci, z postępem pobierania w procentach. */
async function pobierzModel(url: string) {
  const pamiec = await caches.open(PAMIEC).catch(() => null) // tryb prywatny bywa bez pamięci
  const zapisany = await pamiec?.match(url)
  if (zapisany) return new Uint8Array(await zapisany.arrayBuffer())
  const r = await fetch(url)
  if (!r.ok || !r.body) throw new Error(BLAD)
  const czesci: Uint8Array<ArrayBuffer>[] = []
  let jest = 0, procent = 0
  const strumien = r.body.getReader()
  for (;;) {
    const { done, value } = await strumien.read()
    if (done) break
    czesci.push(value)
    jest += value.length
    const p = Math.min(99, Math.floor((100 * jest) / ROZMIAR))
    if (p > procent) postMessage({ postep: (procent = p) })
  }
  const calosc = new Blob(czesci)
  await pamiec?.put(url, new Response(calosc)).catch(() => {}) // brak miejsca: następnym razem pobierze znowu
  return new Uint8Array(await calosc.arrayBuffer())
}

async function laduj() {
  const [model, indeksy] = await Promise.all([
    pobierzModel(`${import.meta.env.BASE_URL}maia3/maia3_simplified.onnx`),
    fetch(`${import.meta.env.BASE_URL}maia3/all_moves_maia3.json`),
  ])
  if (!indeksy.ok) throw new Error(BLAD)
  const sesja = await ort.InferenceSession.create(model)
  return { sesja, indeksy: await indeksy.json() }
}

// bez tego pliku bot gra dalej samą siecią
const debiut: Promise<RuchyLudzi> = fetch(`${import.meta.env.BASE_URL}ruchy-debiutowe.json`)
  .then((r) => { if (!r.ok) throw new Error(); return r.json() }).then((d) => d.pozycje).catch(() => ({}))

const gotowe = laduj()
gotowe.then(() => postMessage({ gotowe: true }), (e) => postMessage({ blad: String(e) }))

// sieć liczy jedną pozycję naraz
let kolejka: Promise<unknown> = Promise.resolve()
onmessage = ({ data }: { data: Zadanie }) => {
  // odliczanie w workerze, bo w karcie w tle przeglądarka spowalnia zwykłe setTimeout
  if ('czekaj' in data) setTimeout(() => postMessage({ id: data.id }), data.czekaj)
  else kolejka = kolejka.then(() => policz(data))
}

type Pytanie = { id: number; fen: string; eloBota: number; eloGracza: number } | { id: number; fen: string; uci: string; elo: number[] }
type Zadanie = Pytanie | { id: number; czekaj: number }

async function policz(data: Pytanie) {
  const { id, fen } = data
  try {
    const { sesja, indeksy } = await gotowe
    if ('uci' in data) return postMessage({ id, log: await logSzanse(ort, sesja, indeksy, fen, data.uci, data.elo) })
    // w debiucie losujemy dokładnie tak często, jak grają ludzie; dalej sieć
    const zPartii = rozkladZPartii(await debiut, fen, data.eloBota)
    if (zPartii) return postMessage({ id, uci: wylosuj(zPartii).uci, rozklad: zPartii })
    const rozklad = await rozkladRuchow(ort, sesja, indeksy, fen, data.eloBota, data.eloGracza)
    postMessage({ id, uci: wylosuj(rozklad, odciecie(data.eloBota)).uci, rozklad })
  } catch (e) {
    postMessage({ id, blad: String(e) })
  }
}
