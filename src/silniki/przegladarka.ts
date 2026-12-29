import { silnikUci, type Silnik } from '../logika/uci'
import type { RuchMaia } from './maia-bot'

export interface OdpowiedzBota { uci: string; rozklad: RuchMaia[] }

export function stockfish(naBlad: (e: string) => void): Silnik & { zamknij(): void } {
  const w = new Worker(`${import.meta.env.BASE_URL}stockfish/stockfish-19-lite-single.js`)
  w.onerror = () => naBlad('Nie udało się uruchomić Stockfisha. Sprawdź połączenie i odśwież stronę.')
  const s = silnikUci({
    wyslij: (l) => w.postMessage(l),
    nasluchuj: (f) => { w.onmessage = (e) => String(e.data).split('\n').forEach(f) },
  }, true)
  return { ...s, zamknij: () => w.terminate() }
}

export type Bot = ReturnType<typeof maia>
export type Sedzia = ReturnType<typeof stockfish>

export function maia(naGotowy: () => void, naBlad: (e: string) => void, naPostep: (procent: number) => void = () => {}) {
  const w = new Worker(new URL('./maia.worker.ts', import.meta.url), { type: 'module' })
  const czekaja = new Map<number, { ok: (o: unknown) => void; zle: (e: Error) => void }>()
  let nr = 0
  const policzone = new Map<string, Promise<number[]>>()
  w.onerror = (e) => naBlad(e.message || 'Błąd bota Maia-3')
  w.onmessage = ({ data }) => {
    if (data.gotowe) return naGotowy()
    if (data.postep !== undefined) return naPostep(data.postep)
    if (data.id === undefined) return naBlad(data.blad)
    const c = czekaja.get(data.id)
    czekaja.delete(data.id)
    if (data.blad) c?.zle(new Error(data.blad))
    else c?.ok(data)
  }
  const pytaj = <T,>(co: object) => new Promise<T>((ok, zle) => {
    czekaja.set(++nr, { ok: ok as (o: unknown) => void, zle })
    w.postMessage({ id: nr, ...co })
  })
  return {
    ruch: (fen: string, eloBota: number, eloGracza: number) => pytaj<OdpowiedzBota>({ fen, eloBota, eloGracza }),
    /** logarytm szansy zagrania ruchu przez człowieka o każdym z podanych Elo */
    logSzanse(fen: string, uci: string, elo: readonly number[]): Promise<number[]> {
      const klucz = `${fen} ${uci}`
      let w = policzone.get(klucz)
      if (!w) {
        w = pytaj<{ log: number[] }>({ fen, uci, elo }).then((x) => x.log)
        w.catch(() => policzone.delete(klucz))
        policzone.set(klucz, w)
      }
      return w
    },
    czekaj: async (ms: number) => { await pytaj({ czekaj: ms }) },
    zamknij: () => w.terminate(),
  }
}
