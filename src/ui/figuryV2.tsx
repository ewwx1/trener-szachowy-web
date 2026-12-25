// Własne rysunki postaci z chess_v2, w tym samym polu 45×45 co zwykłe figury.
import { defaultPieces } from 'react-chessboard'
import type { Postac } from '../logika/chess2'

/** `tlo` to kolor figury, `kreska` kontrast na niej */
const RYSUNKI: Record<Postac, (tlo: string, kreska: string) => React.ReactNode> = {
  // człowiek: głowa z ramionami
  M: (tlo, kreska) => <>
    <path d="M9 39c0-8 6-11 13.500-11S36 31 36 39Z" />
    <circle cx="22.500" cy="17" r="11" />
    <g fill={kreska} stroke="none"><circle cx="18.500" cy="16" r="1.800" /><circle cx="26.500" cy="16" r="1.800" /></g>
    <path d="M18 22q4.500 3.500 9 0" fill="none" stroke={kreska} />
  </>,
  // niedźwiedź: okrągłe uszy i pysk od przodu
  D: (tlo, kreska) => <>
    <circle cx="11.500" cy="13" r="6" /><circle cx="33.500" cy="13" r="6" />
    <circle cx="22.500" cy="25" r="15" />
    <ellipse cx="22.500" cy="31" rx="7.500" ry="6" fill="none" stroke={kreska} />
    <g fill={kreska} stroke="none"><circle cx="16.500" cy="21.500" r="2" /><circle cx="28.500" cy="21.500" r="2" /><ellipse cx="22.500" cy="28.500" rx="3" ry="2" /></g>
  </>,
  // baran: dwa zakręcone rogi i wąski pysk
  A: (tlo, kreska) => <>
    <path d="M22.500 12C13 3 3 11 5 21c2 9 13 8 13 1 0-5-7-5-6 0-4-3-2-10 4-10Z" />
    <path d="M22.500 12C32 3 42 11 40 21c-2 9-13 8-13 1 0-5 7-5 6 0 4-3 2-10-4-10Z" />
    <path d="M15.500 13q7-4 14 0l-3 22q-4 7-8 0Z" />
    <g fill={kreska} stroke="none"><circle cx="19" cy="20" r="1.700" /><circle cx="26" cy="20" r="1.700" /><circle cx="20.500" cy="34" r="1" /><circle cx="24.500" cy="34" r="1" /></g>
  </>,
  // krokodyl: długa otwarta paszcza z zębami
  C: (tlo, kreska) => <>
    <path d="M4 24 28 19q2-8 7-7t4 7q3 2 3 7v3H4Z" />
    <path d="M6 31h36q0 8-12 8Z" />
    <path d="m8 29 3 4 3-4 3 4 3-4 3 4 3-4" fill="#fff" />
    <g fill={kreska} stroke="none"><circle cx="34" cy="17" r="2" /><circle cx="9" cy="25" r="1" /></g>
  </>,
}

const figura = (p: Postac, kolor: 'w' | 'b') => () => {
  const [tlo, kreska] = kolor === 'w' ? ['#fff', '#111'] : ['#222', '#fff']
  return (
    <svg viewBox="0 0 45 45" width="100%" height="100%" fill={tlo} stroke="#111" strokeWidth="1.500" strokeLinejoin="round" strokeLinecap="round">
      {RYSUNKI[p](tlo, kreska)}
    </svg>
  )
}

export const FIGURY_V2: typeof defaultPieces = {
  ...defaultPieces,
  ...Object.fromEntries((['M', 'D', 'A', 'C'] as const).flatMap((p) => (['w', 'b'] as const).map((k) => [k + p, figura(p, k)]))),
}
