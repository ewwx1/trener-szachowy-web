// Pełna baza nazwanych debiutów (lichess-org/chess-openings) ze statystyką prawdziwych partii i oceną silnika.
import type { Kurs, Wariant } from '../dane/debiuty'

export interface Linia {
  eco: string
  nazwa: string
  /** ruchy SAN oddzielone spacją */
  ruchy: string
  /** partie z tą nazwą: [wygrane białych, remisy, wygrane czarnych] */
  partie?: [number, number, number]
  /** Stockfish po ostatnim ruchu, setne pionka z punktu widzenia białych; "#3" / "#-3" = mat */
  ocena?: number | string
}

export type Rodzaj = 'wszystkie' | 'e4' | 'd4' | 'inne' | 'gambity'

/** Znane polskie nazwy, żeby dało się szukać po polsku. */
const POLSKIE: [RegExp, string][] = [
  [/Italian Game/, 'partia włoska'], [/Ruy Lopez/, 'partia hiszpańska'], [/Scotch/, 'partia szkocka'], [/Vienna/, 'partia wiedeńska'],
  [/Sicilian/, 'obrona sycylijska'], [/French Defense/, 'obrona francuska'], [/Caro-Kann/, 'obrona caro-kann'], [/Scandinavian/, 'obrona skandynawska'],
  [/Petrov|Russian Game/, 'obrona pietrowa rosyjska'], [/Philidor/, 'obrona philidora'], [/Pirc/, 'obrona pirca'], [/Alekhine/, 'obrona alechina'],
  [/King's Gambit/, 'gambit królewski'], [/Queen's Gambit/, 'gambit hetmański'], [/Danish/, 'gambit duński'], [/Evans/, 'gambit evansa'],
  [/Slav/, 'obrona słowiańska'], [/King's Indian/, 'obrona królewsko-indyjska'], [/Queen's Indian/, 'obrona hetmańsko-indyjska'], [/Nimzo-Indian/, 'obrona nimzowitscha nimzoindyjska'],
  [/Dutch/, 'obrona holenderska'], [/English/, 'partia angielska'], [/Catalan/, 'partia katalońska'], [/London/, 'system londyński'],
  [/Four Knights/, 'partia czterech skoczków'], [/Three Knights/, 'partia trzech skoczków'], [/Two Knights/, 'obrona dwóch skoczków'], [/Bishop's Opening/, 'debiut gońca'],
  [/Budapest/, 'gambit budapeszteński'], [/Hungarian/, 'debiut węgierski'], [/Polish/, 'debiut polski orangutan sokolski'], [/Queen's Pawn/, 'debiut piona hetmańskiego'],
  [/Dragon/, 'smok'], [/Trap/, 'pułapka'], [/Fried Liver/, 'smażona wątróbka'], [/Exchange/, 'wariant wymienny'], [/Accepted/, 'przyjęty'], [/Declined/, 'odrzucony nieprzyjęty'],
]
export const poPolsku = (nazwa: string) => POLSKIE.filter(([w]) => w.test(nazwa)).map(([, p]) => p).join(' ')

const prosto = (s: string) => s.toLowerCase().replaceAll('ł', 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, '')

export const ilePartii = (l: Linia) => (l.partie ? l.partie[0] + l.partie[1] + l.partie[2] : 0)
export const jestGambitem = (l: Linia) => /gambit/i.test(l.nazwa)

function wRodzaju(l: Linia, r: Rodzaj) {
  if (r === 'wszystkie') return true
  if (r === 'gambity') return jestGambitem(l)
  const pierwszy = l.ruchy.split(' ', 1)[0]
  return r === 'inne' ? pierwszy !== 'e4' && pierwszy !== 'd4' : pierwszy === r
}

/** Każde słowo zapytania musi pasować do nazwy (też polskiej), kodu ECO albo początku ruchów. */
export function szukaj(linie: Linia[], zapytanie: string, rodzaj: Rodzaj): Linia[] {
  const z = prosto(zapytanie).replace(/\d+\.+\s*/g, ' ').trim()
  const slowa = z.split(/\s+/).filter(Boolean)
  return linie
    .filter((l) => {
      if (!wRodzaju(l, rodzaj)) return false
      if (!slowa.length || prosto(l.ruchy).startsWith(z)) return true
      const tekst = `${prosto(l.nazwa)} ${prosto(poPolsku(l.nazwa))} ${l.eco.toLowerCase()}`
      return slowa.every((s) => tekst.includes(s))
    })
    .sort((a, b) => ilePartii(b) - ilePartii(a) || a.ruchy.length - b.ruchy.length)
}

/** Czyj to debiut: obrony i kontrgambity wybierają czarne, resztę zwykle białe. */
export const stronaLinii = (l: Linia): 'w' | 'b' =>
  /Defense|Countergambit|Counterattack|Counter-Gambit|Englund|Budapest|Benko|Benoni|Elephant|Latvian/.test(l.nazwa.split(':')[0] + (/(Countergambit|Counterattack)/.exec(l.nazwa)?.[0] ?? '')) ? 'b' : 'w'

export const numerowane = (ruchy: string) => ruchy.split(' ').map((r, i) => (i % 2 ? r : `${i / 2 + 1}.${r}`)).join(' ')

/** Ocena dla człowieka, np. "+0,4" z punktu widzenia białych. */
export function napisOceny(o: number | string): string {
  if (typeof o === 'string') return `mat w ${o.replace(/[#-]/g, '')} dla ${o.includes('-') ? 'czarnych' : 'białych'}`
  const p = o / 100
  return `${p > 0 ? '+' : p < 0 ? '−' : ''}${Math.abs(p).toFixed(1).replace('.', ',')}`
}

/** Linia z bazy jako wariant do nauki. Objaśnienia opisują tylko to, co widać na planszy. */
export function jakoLekcja(l: Linia, kolor: 'w' | 'b', opisy: string[]): { kurs: Kurs; wariant: Wariant } {
  const ruchy = l.ruchy.split(' ').map((san, i): [string, string] => [san, opisy[i]])
  const wariant: Wariant = { id: `baza:${kolor}:${l.ruchy}`, nazwa: l.nazwa, po: l.eco, ruchy }
  return { wariant, kurs: { id: 'baza', nazwa: 'Baza debiutów', kolor, grupa: 'e4', dla: '', plan: [], warianty: [wariant] } }
}
