import { useMemo } from 'react'

const BARWY = ['#ebecd0', '#81b64c', '#f0c03c', '#ffffff', '#5c8bb0', '#e8912d']

/** Kwadraty jak pola szachownicy spadają raz na planszę po wygranej. */
export function Konfetti() {
  const kawalki = useMemo(() => Array.from({ length: 44 }, (_, i) => ({
    left: `${Math.random() * 100}%`, width: `${1.2 + Math.random() * 1.6}%`, background: BARWY[i % BARWY.length],
    animationDelay: `${Math.random() * 500}ms`, animationDuration: `${1500 + Math.random() * 1100}ms`,
    '--bok': `${Math.random() * 160 - 80}px`, '--obrot': `${Math.random() * 900 - 450}deg`,
  }) as React.CSSProperties), [])
  return <div className="konfetti" aria-hidden>{kawalki.map((style, i) => <i key={i} style={style} />)}</div>
}
