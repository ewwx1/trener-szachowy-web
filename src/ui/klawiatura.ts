import { useEffect, useState } from 'react'

/** Skróty klawiszowe strony. Milczą w polach tekstowych, przy otwartym oknie i z Ctrl/Alt. `f` zwraca true, gdy obsłużyła klawisz. */
export function useKlawisze(f: (e: KeyboardEvent) => boolean) {
  useEffect(() => {
    const g = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return
      if (e.target instanceof HTMLElement && e.target.closest('input:not([type=checkbox]), textarea, select')) return
      // obsłużony klawisz nie idzie dalej: spacja na figurze zaczynałaby przeciąganie klawiaturą
      if (f(e)) { e.preventDefault(); e.stopPropagation() }
    }
    window.addEventListener('keydown', g, true)
    return () => window.removeEventListener('keydown', g, true)
  })
}

/** Dokąd prowadzi strzałka z ruchu `teraz` na linii o długości `ile`: lewo i prawo o ruch, góra na początek, dół na koniec. */
export function celStrzalki(klawisz: string, teraz: number, ile: number): number | null {
  const cel = { ArrowLeft: teraz - 1, ArrowRight: teraz + 1, ArrowUp: 0, ArrowDown: ile }[klawisz]
  return cel === undefined ? null : Math.max(0, Math.min(ile, cel))
}

/**
 * Oglądanie wcześniejszych pozycji strzałkami, bez wychodzenia poza to, co już zagrano.
 * Zwraca numer oglądanej pozycji (null = bieżąca). Nowy `klucz` wraca do bieżącej.
 * `dalej`: co robi strzałka w prawo na bieżącej pozycji. Przytrzymany klawisz tego nie wywołuje.
 */
export function usePodglad(ile: number, klucz: string, dalej?: () => void): [number | null, () => void] {
  const [p, setP] = useState<{ klucz: string; n: number } | null>(null)
  const n = p?.klucz === klucz && p.n < ile ? p.n : null
  useKlawisze((e) => {
    if (dalej && n === null && e.key === 'ArrowRight') {
      if (!e.repeat) dalej()
      return true
    }
    const cel = ile ? celStrzalki(e.key, n ?? ile, ile) : null
    if (cel === null) return false
    setP(cel === ile ? null : { klucz, n: cel })
    return true
  })
  return [n, () => setP(null)]
}
