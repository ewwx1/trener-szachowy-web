// Własne dźwięki liczone w Web Audio, bez plików. Grają też wtedy, gdy karta jest w tle.
import type { Dzwiek } from '../logika/dzwiek'

let ctx: AudioContext | null = null
let glosnosc = 0.7
let szum: AudioBuffer | null = null

export function ustawGlosnosc(g: number) { glosnosc = g }

/** Przeglądarka pozwala na dźwięk dopiero po kliknięciu lub klawiszu. */
export function odblokujDzwiek() {
  ctx ??= new AudioContext()
  if (ctx.state === 'suspended') void ctx.resume()
}

/** Uderzenie drewna o drewno: krótki szum i niski rezonans. */
function stuk(c: BaseAudioContext, wyj: AudioNode, t: number, ton: number, sila: number) {
  if (!szum || szum.sampleRate !== c.sampleRate) {
    szum = c.createBuffer(1, Math.ceil(c.sampleRate * 0.1), c.sampleRate)
    const d = szum.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  const n = c.createBufferSource()
  n.buffer = szum
  const f = c.createBiquadFilter()
  f.type = 'bandpass'; f.frequency.value = ton * 7; f.Q.value = 1.1
  const g = c.createGain()
  g.gain.setValueAtTime(sila * 1.6, t)
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.05)
  n.connect(f).connect(g).connect(wyj)
  n.start(t); n.stop(t + 0.08)
  nuta(c, wyj, t, ton, sila, 0.09, ton * 0.6)
}

function nuta(c: BaseAudioContext, wyj: AudioNode, t: number, ton: number, sila: number, czas: number, doTonu = ton) {
  const o = c.createOscillator()
  o.frequency.setValueAtTime(ton, t)
  o.frequency.exponentialRampToValueAtTime(doTonu, t + czas)
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(sila, t + 0.004)
  g.gain.exponentialRampToValueAtTime(0.0005, t + czas)
  o.connect(g).connect(wyj)
  o.start(t); o.stop(t + czas + 0.02)
}

export function zagrajNa(c: BaseAudioContext, wyj: AudioNode, d: Dzwiek, t: number) {
  switch (d) {
    case 'ruch': return stuk(c, wyj, t, 240, 0.6)
    case 'bicie': stuk(c, wyj, t, 330, 0.8); return stuk(c, wyj, t + 0.045, 200, 0.6)
    case 'roszada': stuk(c, wyj, t, 250, 0.6); return stuk(c, wyj, t + 0.11, 220, 0.6)
    case 'szach': stuk(c, wyj, t, 260, 0.6); return nuta(c, wyj, t + 0.03, 880, 0.25, 0.18)
    case 'promocja': stuk(c, wyj, t, 240, 0.5); nuta(c, wyj, t + 0.05, 587, 0.22, 0.15); return nuta(c, wyj, t + 0.14, 880, 0.22, 0.25)
    case 'premove': return stuk(c, wyj, t, 420, 0.2)
    case 'start': nuta(c, wyj, t, 392, 0.22, 0.18); return nuta(c, wyj, t + 0.12, 523, 0.22, 0.3)
    case 'koniec': nuta(c, wyj, t, 523, 0.25, 0.3); nuta(c, wyj, t + 0.14, 392, 0.25, 0.3); return nuta(c, wyj, t + 0.28, 330, 0.25, 0.55)
    case 'czas': nuta(c, wyj, t, 988, 0.2, 0.09); return nuta(c, wyj, t + 0.14, 988, 0.2, 0.09)
  }
}

export function graj(d: Dzwiek, poSekundach = 0) {
  if (!ctx || glosnosc <= 0) return
  if (ctx.state === 'suspended') void ctx.resume()
  const g = ctx.createGain()
  g.gain.value = glosnosc
  g.connect(ctx.destination)
  zagrajNa(ctx, g, d, ctx.currentTime + 0.005 + poSekundach)
}
