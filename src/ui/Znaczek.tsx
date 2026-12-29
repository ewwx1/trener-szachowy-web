import { NAZWY, type Etykieta } from '../logika/ocena'

const linia = (d: string) => <path d={d} fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
const SYMBOLE: Record<Etykieta, React.ReactNode> = {
  genialny: '!!', swietny: '!', niedokladnosc: '?!', blad: '?', grubyBlad: '??',
  najlepszy: <path d="m12 4.500 2.300 4.900 5.200.7-3.800 3.700.9 5.300L12 16.500l-4.600 2.600.9-5.300-3.800-3.700 5.200-.7z" fill="currentColor" />,
  bardzoDobry: linia('m5.500 13 3 3.500 6-8M13 16l.6.5 6-8'),
  dobry: linia('m6.500 12.500 4 4 7.500-9'),
  ksiazkowy: linia('M12 8c-1.500-1-3.500-1.300-6-1.300v9.800c2.500 0 4.500.4 6 1.500 1.500-1.100 3.500-1.500 6-1.500V6.700c-2.500 0-4.500.3-6 1.300Zm0 0v10'),
  przeoczenie: linia('m7.500 7.500 9 9M16.500 7.500l-9 9'),
}

export function Znaczek({ etykieta }: { etykieta: Etykieta }) {
  const s = SYMBOLE[etykieta]
  return <span className={`znaczek z-${etykieta}`} role="img" aria-label={NAZWY[etykieta]}>{typeof s === 'string' ? s : <svg viewBox="0 0 24 24" aria-hidden>{s}</svg>}</span>
}
