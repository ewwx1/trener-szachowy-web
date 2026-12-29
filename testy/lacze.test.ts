import { describe, expect, it, vi } from 'vitest'

const klienci: Klient[] = []
class Klient {
  connected = false
  zakonczony = false
  wyslane: string[] = []
  private f: Record<string, (() => void)[]> = {}
  on(z: string, f: () => void) { (this.f[z] ??= []).push(f); return this }
  subscribe() {}
  publish(temat: string, _dane: string, _o?: unknown, potwierdz?: (e?: Error) => void) {
    this.wyslane.push(temat)
    potwierdz?.()
  }
  end() { this.zakonczony = true }
  polacz() { this.connected = true; this.f.connect?.forEach((f) => f()) }
}
vi.mock('mqtt', () => ({ default: { connect: () => { const k = new Klient(); klienci.push(k); return k } } }))

const { polacz } = await import('../src/siec/lacze')
const czekaj = (ms: number) => new Promise((ok) => setTimeout(ok, ms))
const stan = { gracz: 'A', nr: 1, kolorA: 'w' as const, tempo: null, ruchy: [], zegar: null, dalem: 0, czat: [], przerywam: true }
const moje = (k: Klient) => k.wyslane.filter((t) => t.endsWith('/a'))

describe('łącze', () => {
  it('„Przerwij” kliknięte, zanim serwer się połączył, i tak dochodzi', async () => {
    const l = await polacz('ABC234', 'a', { stan: () => {} })
    l.wyslij(stan)
    l.zamknij()
    await czekaj(700)
    expect(klienci.every((k) => !k.zakonczony)).toBe(true)
    klienci[0].polacz()
    expect(moje(klienci[0])).toHaveLength(1)
    await czekaj(700)
    expect(klienci.every((k) => k.zakonczony)).toBe(true)
  })
})
