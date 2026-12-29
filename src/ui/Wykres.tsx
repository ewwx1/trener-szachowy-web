import type { Etykieta } from '../logika/ocena'

const KOLOR: Partial<Record<Etykieta, string>> = { genialny: '#1baca6', swietny: '#5c8bb0', niedokladnosc: '#d9a520', blad: '#e07b25', grubyBlad: '#c93430', przeoczenie: '#d0566a' }

interface Props {
  /** szansa białych po każdym półruchu, z pozycją startową; null = jeszcze nieocenione */
  szanse: (number | null)[]
  etykiety: (Etykieta | undefined)[]
  biezacy: number
  skocz: (od: number) => void
}

/** Wykres przewagi: biała powierzchnia to szansa białych. Kliknięcie przenosi do ruchu. */
export function Wykres({ szanse, etykiety, biezacy, skocz }: Props) {
  const n = Math.max(1, szanse.length - 1)
  const gotowe = szanse.findIndex((s) => s === null)
  const punkty = szanse.slice(0, gotowe < 0 ? szanse.length : gotowe) as number[]
  const x = (i: number) => (i / n) * 100
  const obszar = `M0,100 ${punkty.map((s, i) => `L${x(i)},${100 - s * 100}`).join(' ')} L${x(punkty.length - 1)},100 Z`
  return (
    <div className="wykres" role="slider" aria-label="Wykres przewagi" aria-valuemin={0} aria-valuemax={n} aria-valuenow={biezacy}
      onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); skocz(Math.round(((e.clientX - r.left) / r.width) * n)) }}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
        <path d={obszar} fill="#f4f3f1" />
        <line x1="0" x2="100" y1="50" y2="50" stroke="#8884" vectorEffect="non-scaling-stroke" />
        <line x1={x(biezacy)} x2={x(biezacy)} y1="0" y2="100" stroke="#81b64c" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      </svg>
      {punkty.map((s, i) => { const k = i && KOLOR[etykiety[i - 1]!]; return k ? <i key={i} style={{ left: `${x(i)}%`, top: `${100 - s * 100}%`, background: k }} /> : null })}
    </div>
  )
}
