import { useEffect, useRef, useState } from 'react'
import { useRuchome } from './Ustawienia'

/** Liczba, która dolicza do nowej wartości, zamiast przeskakiwać. */
export function Licznik({ wartosc, od }: { wartosc: number; od?: number }) {
  const ruchome = useRuchome()
  const [teraz, setTeraz] = useState(ruchome ? od ?? wartosc : wartosc)
  const widoczna = useRef(teraz)
  widoczna.current = teraz
  useEffect(() => {
    const start = widoczna.current
    if (!ruchome || start === wartosc) return setTeraz(wartosc)
    const t0 = performance.now()
    let klatka = requestAnimationFrame(function krok(t) {
      const x = Math.min(1, Math.max(0, t - t0) / 700)
      setTeraz(Math.round(start + (wartosc - start) * (1 - (1 - x) ** 3)))
      if (x < 1) klatka = requestAnimationFrame(krok)
    })
    return () => cancelAnimationFrame(klatka)
  }, [wartosc, ruchome])
  return <>{teraz}</>
}
