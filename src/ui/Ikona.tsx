import { defaultPieces } from 'react-chessboard'

// Własne ikony: jedna grubość linii, pole 24x24.
const KSZTALTY = {
  graj: <><circle cx="12" cy="7.2" r="3.4" /><path d="M8.6 11.4h6.8M10.2 11.4c0 3.2-1 5.2-3 7.1h9.6c-2-1.9-3-3.9-3-7.1" /><path d="M6 20.5h12" /></>,
  debiuty: <><path d="M12 6.5C10 5 7 4.5 3.5 4.5v13c3.5 0 6.5.5 8.5 2 2-1.5 5-2 8.5-2v-13C17 4.5 14 5 12 6.5Z" /><path d="M12 6.5v13" /></>,
  zadania: <><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="4" /><circle cx="12" cy="12" r=".6" fill="currentColor" /></>,
  bledy: <><path d="M4.5 12a7.5 7.5 0 1 0 2.3-5.4" /><path d="M4.5 4.5v4h4" /></>,
  analiza: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></>,
  ustawienia: <><path d="M4 7.5h9M18 7.5h2M4 16.5h2M11 16.5h9" /><circle cx="15.5" cy="7.5" r="2.3" /><circle cx="8.5" cy="16.5" r="2.3" /></>,
  nauka: <><path d="M3 9.5 12 5l9 4.5-9 4.5z" /><path d="M7 12v4.5c3 2.200 7 2.200 10 0V12M21 9.500v5" /></>,
  naslepo: <><path d="M3 12c2.500-4 5.500-6 9-6s6.500 2 9 6c-2.500 4-5.500 6-9 6s-6.500-2-9-6Z" /><path d="M4 20 20 4" /></>,
  koncowki: <path d="M6 21V4M6 5h12l-3 3.5 3 3.5H6" />,
  dalej: <path d="m9.5 5.5 6.5 6.5-6.5 6.5" />,
  wstecz: <path d="M14.5 5.5 8 12l6.5 6.5" />,
  poczatek: <path d="M17.5 5.5 11 12l6.5 6.5M6.5 5.5v13" />,
  koniec: <path d="M6.5 5.5 13 12l-6.5 6.5M17.5 5.5v13" />,
  odtworz: <path d="M8 5.5v13l10-6.5z" fill="currentColor" />,
  pauza: <path d="M8.5 6v12M15.5 6v12" strokeWidth="3" />,
  cofnij: <><path d="M9 5 4.5 9.5 9 14" /><path d="M5 9.5h9a5 5 0 0 1 0 10h-3" /></>,
  wskazowka: <><path d="M9 16.5c0-2-3-3.3-3-7a6 6 0 0 1 12 0c0 3.700-3 5-3 7z" /><path d="M10 20h4" /></>,
  poddaj: <path d="M6 20.500V4.500h11.500L15 8.500l2.500 4H6" />,
  remis: <path d="M6 9.5h12M6 15h12" />,
  obroc: <><path d="M5 9a7.5 7.5 0 0 1 13-1.5M19 15a7.5 7.5 0 0 1-13 1.5" /><path d="M18.5 3.5v4.500H14M5.500 20.500V16H10" /></>,
  pobierz: <path d="M12 4v11M7.500 11l4.500 4.500 4.500-4.500M5 20h14" />,
} as const

export type NazwaIkony = keyof typeof KSZTALTY
export function Ikona({ nazwa }: { nazwa: NazwaIkony }) {
  return <svg className="ikona" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{KSZTALTY[nazwa]}</svg>
}

/** Ta sama figura co na planszy, np. 'wN'. */
export function Figura({ kod }: { kod: string }) {
  const F = defaultPieces[kod]
  return <span className="figura" aria-hidden><F /></span>
}
