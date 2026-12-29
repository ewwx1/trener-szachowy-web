import type { Teoria } from './teoria'
import { koniec2, maCzymMatowac, odtworz2 } from './chess2'
import { Chess } from 'chess.js'
import { NAZWY } from './ocena'
import type { Ocena } from './sedzia'
import { cofnijDodatek, dodatekPoRuchu, uplyw, type Zegar } from './zegar'
import { koniec, odtworz, wykonaj, type Pozycja } from './szachy'

export interface RuchPartii {
  uci: string
  san: string
  ocena?: Ocena
  /** zagrany po obejrzeniu wskazówki */
  wspomagany?: boolean
}

export interface Wiadomosc { n: number; t: number; tekst: string; moja: boolean }

export interface Znajomy {
  kod: string
  /** 'a' założył grę, 'b' dołączył */
  rola: 'a' | 'b'
  /** losowy identyfikator miejsca, żeby trzecia osoba nie weszła na ten sam kod */
  gracz: string
  /** numer partii z tym kodem; rośnie przy rewanżu */
  nr: number
  /** kolor zakładającego w partii nr 0 */
  kolorA: 'w' | 'b'
  /** rywal dołączył */
  jest?: boolean
  czat: Wiadomosc[]
  /** numer półruchu, przy którym proponuję remis / propozycję odrzuciłem / przyjąłem */
  proponuje?: number
  odrzucilem?: number
  przyjalem?: number
  /** to samo po stronie rywala */
  rywalProponuje?: number
  rywalOdrzucil?: number
  rewanz?: boolean
  rywalRewanz?: boolean
  /** ile razy dałem i dostałem +15 s */
  dalem: number
  dostalem: number
  zapisano?: number
}

/** Ruch gracza, który został cofnięty. `przed`: ruchy UCI prowadzące do pozycji. */
export interface Cofniety extends RuchPartii { od: number; przed: string }

export interface SzacunekElo { elo: number; od: number; do: number }

export interface Partia {
  id: string
  data: string // ISO
  kolorGracza: 'w' | 'b'
  eloBota: number // skala Lichess
  ruchy: RuchPartii[]
  poddana?: boolean
  /** remis za zgodą obu stron */
  remis?: boolean
  /** strona, która opuściła partię ze znajomym i przegrała walkowerem */
  porzucil?: 'w' | 'b'
  /** strona rywala, która się poddała (własne poddanie to `poddana`) */
  poddalRywal?: boolean
  /** partia ze znajomym; brak = z botem */
  znajomy?: Znajomy
  /** partia zagrana na chess.com i pobrana stamtąd; wynik bierzemy z zapisu, nie z planszy */
  chessCom?: { przeciwnik: string; ranking: number; tempo?: 'rapid' | 'blitz'; mojRanking?: number; wynik: '1-0' | '0-1' | '1/2-1/2'; powod: string }
  /** dziwne figury; tylko ze znajomym, bez ocen */
  wariant?: 'chess_v2'
  /** brak = partia bez zegara */
  zegar?: Zegar
  /** strona, której skończył się czas */
  naCzas?: 'w' | 'b'
  cofniete?: Cofniety[]
  /** szacunek Elo za tę partię, skala Lichess; null = za mało ruchów */
  elo?: SzacunekElo | null
  /** dane do poziomu ze wszystkich partii: sumy logarytmów w punktach SIATKA_ELO */
  slad?: number[]
  /** oceny z analizy po partii dla ruchów, które nie miały oceny (klucz: numer ruchu od 0) */
  analiza?: Record<number, Ocena>
  /** partia bez pomocy: oceny, wskazówki i cofanie dopiero po końcu */
  sprawdzian?: boolean
  /** partia z planu w trybie „Nauka” (dzień RRRR-MM-DD) */
  nauka?: string
  /** partia na ślepo: figury niewidoczne; `podglady` = ile razy pokazano planszę */
  naslepo?: { podglady: number }
  /** gdzie partia zeszła z teorii debiutu */
  teoria?: Teoria
}

export const pozycja = (p: Partia, doRuchu = p.ruchy.length): Pozycja => ({ ruchy: p.ruchy.slice(0, doRuchu).map((r) => r.uci) })

/** Z tego ziarna obie strony losują postać w chess_v2. */
export const ziarno = (p: Partia) => `${p.znajomy!.kod}-${p.znajomy!.nr}`
export const przebieg = (p: Partia) => odtworz2(ziarno(p), p.ruchy.map((r) => r.uci))

export function dodajRuch(p: Partia, uci: string, ocena?: Ocena): Partia {
  const san = p.wariant ? odtworz2(ziarno(p), [...p.ruchy.map((r) => r.uci), uci]).ruchy.at(-1)!.zapis : wykonaj(odtworz(pozycja(p)), uci).san
  const strona = p.ruchy.length % 2 === 0 ? 'w' : 'b'
  return { ...p, ruchy: [...p.ruchy, { uci, san, ocena }], zegar: p.zegar && dodatekPoRuchu(p.zegar, strona) }
}

export function cofnijRuch(p: Partia): Partia {
  const strona = p.ruchy.length % 2 === 1 ? 'w' : 'b'
  return { ...p, ruchy: p.ruchy.slice(0, -1), zegar: p.zegar && cofnijDodatek(p.zegar, strona) }
}

/** Czy gracz ma co cofnąć. */
export const moznaCofnac = (p: Partia) => p.ruchy.length >= (p.kolorGracza === 'w' ? 1 : 2)

/**
 * Cofa do ostatniej decyzji gracza: jego ruch i ewentualną odpowiedź bota. Działa też po końcu partii.
 */
export function cofnijDoGracza(p: Partia): Partia {
  if (!moznaCofnac(p)) return p
  let x: Partia = { ...p, poddana: undefined, remis: undefined, naCzas: undefined, elo: undefined, slad: undefined, analiza: undefined, teoria: undefined }
  do {
    const r = x.ruchy.at(-1)!
    const od = x.ruchy.length - 1
    x = cofnijRuch(x)
    if ((od % 2 === 0 ? 'w' : 'b') === p.kolorGracza)
      x = { ...x, cofniete: [...(x.cofniete ?? []), { ...r, od, przed: x.ruchy.map((y) => y.uci).join(' ') }] }
  } while ((x.ruchy.length % 2 === 0 ? 'w' : 'b') !== x.kolorGracza)
  // po przegranej na czas dostajemy pół minuty, inaczej partia skończyłaby się od razu
  if (x.zegar) x = { ...x, zegar: { ...x.zegar, w: Math.max(x.zegar.w, p.naCzas === 'w' ? 30_000 : 1), b: Math.max(x.zegar.b, p.naCzas === 'b' ? 30_000 : 1) } }
  return x
}

/** Odejmuje czas stronie na ruchu i zaznacza przegraną na czas. */
export function tyknij(p: Partia, strona: 'w' | 'b', ms: number): Partia {
  if (!p.zegar || p.naCzas) return p
  const zegar = uplyw(p.zegar, strona, ms)
  return { ...p, zegar, naCzas: zegar[strona] === 0 ? strona : undefined }
}

export function wynikPartii(p: Partia) {
  const wygrywa = (k: 'w' | 'b') => (k === 'w' ? '1-0' : '0-1')
  const rywalGracza = p.kolorGracza === 'w' ? 'b' : 'w'
  if (p.chessCom) return { wynik: p.chessCom.wynik, powod: p.chessCom.powod } as const
  if (p.poddana) return { wynik: wygrywa(rywalGracza), powod: 'poddanie' } as const
  if (p.poddalRywal) return { wynik: wygrywa(p.kolorGracza), powod: 'poddanie' } as const
  if (p.porzucil) return { wynik: wygrywa(p.porzucil === 'w' ? 'b' : 'w'), powod: 'opuszczenie partii' } as const
  if (p.remis) return { wynik: '1/2-1/2', powod: 'zgoda obu graczy' } as const
  if (p.wariant) {
    const { stan } = przebieg(p)
    const naPlanszy = koniec2(stan)
    if (naPlanszy || !p.naCzas) return naPlanszy
    if (!maCzymMatowac(stan, p.naCzas === 'w' ? 'b' : 'w')) return { wynik: '1/2-1/2', powod: 'czas, a rywal nie ma czym matować' } as const
    return { wynik: p.naCzas === 'w' ? '0-1' : '1-0', powod: 'czas' } as const
  }
  const gra = odtworz(pozycja(p))
  const naPlanszy = koniec(gra)
  if (naPlanszy) return naPlanszy
  if (!p.naCzas) return null
  // sam król (albo król z jedną lekką figurą) nie może wygrać na czas
  const rywal = p.naCzas === 'w' ? 'b' : 'w'
  const figury = gra.board().flat().filter((f) => f && f.color === rywal && f.type !== 'k').map((f) => f!.type)
  if (!figury.length || (figury.length === 1 && (figury[0] === 'n' || figury[0] === 'b')))
    return { wynik: '1/2-1/2', powod: 'czas, a rywal nie ma czym matować' } as const
  return { wynik: p.naCzas === 'w' ? '0-1' : '1-0', powod: 'czas' } as const
}

/**
 * Czy bot zgodzi się na remis. To nie wybór ruchu: `cpBota` to ocena Stockfisha z perspektywy bota.
 * Zgadza się, gdy stoi wyraźnie gorzej, a po 40 półruchach także w równej pozycji.
 */
export const botPrzyjmujeRemis = (cpBota: number, polruchow: number) =>
  (polruchow >= 10 && cpBota <= -150) || (polruchow >= 40 && cpBota <= 30)

/** Partie, w których ruchy gracza nie dostały ocen w trakcie gry. */
export const ocenianaPoPartii = (p: Partia) => !!(p.sprawdzian || p.znajomy || p.chessCom)

/** Ile ruchów gracza czeka na ocenę po partii bez podpowiedzi albo ze znajomym. */
export const bezOceny = (p: Partia) =>
  !ocenianaPoPartii(p) || !wynikPartii(p) ? 0 : p.ruchy.filter((r, i) => !r.ocena && (i % 2 === 0 ? 'w' : 'b') === p.kolorGracza).length

/** Przybliżenie: chess.com rapid 1000 to orientacyjnie Lichess 1400-1550. */
export const szacunekChessCom = (lichess: number) => Math.max(100, Math.round((lichess - 450) / 50) * 50)
export const zChessCom = (chessCom: number) => chessCom + 450

export function doPgn(p: Partia): string {
  const gra = new Chess()
  const bot = p.chessCom ? p.chessCom.przeciwnik : p.znajomy ? 'Znajomy' : `Bot Maia-3 (ok. ${szacunekChessCom(p.eloBota)} chess.com, szacunek)`
  const wynik = wynikPartii(p)?.wynik ?? '*'
  gra.setHeader('Event', 'Trener szachowy')
  gra.setHeader('Site', p.chessCom ? 'chess.com' : 'lokalnie')
  gra.setHeader('Date', p.data.slice(0, 10).replaceAll('-', '.'))
  gra.setHeader('White', p.kolorGracza === 'w' ? 'Gracz' : bot)
  gra.setHeader('Black', p.kolorGracza === 'b' ? 'Gracz' : bot)
  gra.setHeader('Result', wynik)
  gra.setHeader('TimeControl', p.zegar ? `${p.zegar.minuty * 60}+${p.zegar.dodatek}` : '-')
  for (const r of p.ruchy) {
    wykonaj(gra, r.uci)
    if (r.ocena) gra.setComment(NAZWY[r.ocena.etykieta])
  }
  // bez maxWidth: łamanie wierszy w chess.js 1.4.0 potrafi skleić ruch z numerem następnego
  const tekst = gra.pgn()
  return tekst.trimEnd().endsWith(wynik) ? tekst : `${tekst.trimEnd()} ${wynik}`
}
