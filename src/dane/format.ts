import type { Grupa, Kurs, Wariant } from './debiuty'

/**
 * Znak „?” po ruchu (np. „Ng8? ...”) to celowo pokazany błąd: test silnika wymaga, żeby naprawdę nim był.
 * @param ostroznie 'ryzyko' = świadomie ryzykowny gambit: silnik ocenia go gorzej, co pokazujemy przy wariancie;
 *   inny napis = to samo z własnym ostrzeżeniem
 */
export function w(id: string, nazwa: string, po: string, tekst: string, ostroznie?: string): Wariant {
  const bledy: number[] = []
  const ruchy = tekst.trim().split('\n').map((l, nr): [string, string] => {
    const i = l.indexOf(' ')
    let san = l.slice(0, i)
    if (san.endsWith('?')) { san = san.slice(0, -1); bledy.push(nr) }
    return [san, l.slice(i + 1).trim()]
  })
  return { id, nazwa, po, ruchy, ...(ostroznie && { ryzyko: true }), ...(ostroznie && ostroznie !== 'ryzyko' && { uwaga: ostroznie }), ...(bledy.length && { bledy }) }
}

export const kurs = (id: string, nazwa: string, kolor: 'w' | 'b', grupa: Grupa, dla: string, plan: string[], warianty: Wariant[]): Kurs =>
  ({ id, nazwa, kolor, grupa, dla, plan, warianty })
