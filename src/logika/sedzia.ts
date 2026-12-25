import { etykieta, strata, szansa, ZATRZYMUJACE, type Etykieta, type Wynik } from './ocena'
import { wKsiazce, type Ksiazka } from './ksiazka'
import { jestOczywisty, jestPoswieceniem, koniec, odtworz, wykonaj, type Pozycja } from './szachy'
import type { Linia, Silnik } from './uci'

/** Stała liczba węzłów = powtarzalna ocena. */
export const WEZLY_PRZED = 800_000
export const WEZLY_RUCHU = 400_000
/** razem z zapasem mieszczą się w 3,5 s */
const MAX_MS_PRZED = 1900
const MAX_MS_RUCHU = 800

export const DLUGOSC_LINII = 10

export interface Ocena {
  etykieta: Etykieta
  strata: number
  /** szansa gracza po najlepszym i po zagranym ruchu, 0..1 */
  eNajlepszy: number
  eZagrany: number
  najlepszyRuch: string
  /** najlepsza odpowiedź rywala na zagrany ruch */
  kara: string | null
  /** ocena po ruchu z perspektywy białych */
  dlaBialych: Wynik
  /** tylko przy błędach, do wyjaśnienia: linia od najlepszego ruchu i od odpowiedzi rywala */
  linia?: string[]
  liniaKary?: string[]
}

export const odwroc = (w: Wynik): Wynik => (w.mate !== undefined ? { mate: -w.mate } : { cp: -w.cp })

export const analizaPrzed = (s: Silnik, p: Pozycja) => s.analizuj(p, { wezly: WEZLY_PRZED, warianty: 2, maxMs: MAX_MS_PRZED })

/**
 * @param przed wynik analizaPrzed dla tej samej pozycji (można policzyć zawczasu)
 * @param eRywal szansa gracza po jego poprzednim ruchu; z niej liczymy błąd rywala
 */
export async function ocenRuch(
  s: Silnik, ksiazka: Ksiazka, p: Pozycja, uci: string,
  przed: Promise<Linia[]> = analizaPrzed(s, p), poprzednieE: number | null = null,
): Promise<Ocena> {
  const linie = await przed
  const najlepsza = linie[0]
  const gra = odtworz(p)
  const fenPrzed = gra.fen()
  const kolor = gra.turn()
  const legalne = gra.moves().length
  wykonaj(gra, uci)
  const po: Pozycja = { start: p.start, ruchy: [...p.ruchy, uci] }

  const stan = koniec(gra)
  let zagrana: Linia | undefined
  if (stan) zagrana = { ...(stan.powod === 'mat' ? { mate: 1 } : { cp: 0 }), pv: [uci] }
  else {
    zagrana = linie.find((l) => l.pv[0] === uci)
    zagrana ??= (await s.analizuj(p, { wezly: WEZLY_RUCHU, warianty: 1, tylko: uci, maxMs: MAX_MS_RUCHU }))[0]
  }

  const toRuchSilnika = uci === najlepsza.pv[0]
  const dane = {
    najlepszy: toRuchSilnika ? zagrana : (najlepsza as Wynik),
    zagrany: zagrana as Wynik,
    toRuchSilnika,
    alternatywa: legalne > 1 ? (linie.find((l) => l.pv[0] !== uci) ?? null) : null,
    wKsiazce: wKsiazce(ksiazka, gra.fen()),
    poswiecenie: jestPoswieceniem(fenPrzed, uci),
    oczywisty: stan?.powod === 'mat' || jestOczywisty(p, uci),
    stratRywala: poprzednieE === null ? null : Math.max(0, szansa(najlepsza) - poprzednieE),
  }

  let liniaKary = stan ? [] : zagrana.pv.slice(1)
  if (!stan && !liniaKary.length) liniaKary = (await s.analizuj(po, { wezly: WEZLY_RUCHU, warianty: 1, maxMs: 200 }))[0]?.pv ?? []

  const wynik: Wynik = stan?.powod === 'mat' ? { mate: 1 } : zagrana
  const nazwa = etykieta(dane)
  return {
    etykieta: nazwa,
    strata: strata(dane),
    eNajlepszy: szansa(dane.najlepszy),
    eZagrany: szansa(dane.zagrany),
    najlepszyRuch: najlepsza.pv[0],
    kara: liniaKary[0] ?? null,
    dlaBialych: kolor === 'w' ? wynik : odwroc(wynik),
    ...(ZATRZYMUJACE.includes(nazwa) && { linia: najlepsza.pv.slice(0, DLUGOSC_LINII), liniaKary: liniaKary.slice(0, DLUGOSC_LINII) }),
  }
}
