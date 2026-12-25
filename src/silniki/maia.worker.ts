import * as ort from 'onnxruntime-web/wasm'
import { rozkladZPartii, type RuchyLudzi } from '../logika/debiutBota'
import { logSzanse, odciecie, rozkladRuchow, wylosuj } from './maia-bot'

ort.env.wasm.numThreads = 1
ort.env.wasm.wasmPaths = { wasm: new URL(`${import.meta.env.BASE_URL}ort/ort-wasm-simd-threaded.wasm`, self.location.origin).href }

async function laduj() {
  const [model, indeksy] = await Promise.all([
    fetch(`${import.meta.env.BASE_URL}maia3/maia3_simplified.onnx`),
    fetch(`${import.meta.env.BASE_URL}maia3/all_moves_maia3.json`),
  ])
  if (!model.ok || !indeksy.ok) throw new Error('Nie udało się pobrać bota. Sprawdź połączenie i odśwież stronę.')
  const sesja = await ort.InferenceSession.create(new Uint8Array(await model.arrayBuffer()))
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
