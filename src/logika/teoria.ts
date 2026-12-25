// Gdzie partia zeszła z teorii debiutu i co się tam gra. Teoria = nazwane linie Lichess i kursy; jakość ruchów ocenia Stockfish.
import type { Kurs } from '../dane/debiuty'
import { ilePartii, type Linia } from './baza'
import { nazwaDebiutu, wKsiazce, type Ksiazka } from './ksiazka'
import type { Etykieta } from './ocena'
import { opisRuchu } from './opis'
import type { Partia } from './partia'
import { zapiszWynik } from './powtorki'
import { analizaPrzed, ocenRuch } from './sedzia'
import { epd, odtworz, uciRuchu, wykonaj } from './szachy'
import type { Silnik } from './uci'
import { wczytajBledy, zapiszBledy, type Magazyn } from './zapis'

export interface RuchTeorii { uci: string; san: string; dlaczego: string; kurs?: string }

export interface Teoria {
  /** gracz albo rywal zagrał poza teorią; koniec = nikt, po prostu skończyła się baza */
  kto: 'gracz' | 'rywal' | 'koniec'
  /** numer pierwszego półruchu poza teorią, od 0 */
  nr: number
  debiut: string
  /** co gra się w tym miejscu, najpierw polecany; tylko ruchy, które silnik uznaje za dobre */
  ruchy: RuchTeorii[]
}

/** Teoretyczna strata, od której ruchu z bazy już nie polecamy. */
const MAKS_STRATA = 0.05
const ILU_KANDYDATOW = 4

/** Pierwszy półruch po ostatniej pozycji z książki i ruchy, które zostałyby w książce. */
export function zejscie(k: Ksiazka, ruchy: string[]): { nr: number; kontynuacje: string[] } {
  const gra = odtworz({ ruchy: [] })
  let nr = 0
  ruchy.forEach((u, i) => { wykonaj(gra, u); if (wKsiazce(k, gra.fen())) nr = i + 1 })
  const tu = odtworz({ ruchy: ruchy.slice(0, nr) })
  const kontynuacje = tu.moves({ verbose: true }).filter((m) => wKsiazce(k, m.after)).map(uciRuchu)
  return { nr, kontynuacje }
}

/** Najpierw ruch z kursu, potem częściej grane linie z bazy. */
export function uporzadkuj(ruchy: string[], kontynuacje: string[], kolor: 'w' | 'b', linie: Linia[], kursy: Kurs[]): RuchTeorii[] {
  const gra = odtworz({ ruchy })
  const fen = gra.fen()
  const tu = epd(fen)
  const poczatek = gra.history().join(' ')

  const zKursu = new Map<string, { kurs: string; dlaczego: string }>()
  for (const kurs of kursy) if (kurs.kolor === kolor) for (const w of kurs.warianty) {
    const g = odtworz({ ruchy: [] })
    for (const [san, dlaczego] of w.ruchy) {
      const jest = epd(g.fen()) === tu
      const uci = uciRuchu(g.move(san))
      if (jest) { if (!zKursu.has(uci) && !w.ryzyko) zKursu.set(uci, { kurs: kurs.nazwa, dlaczego }); break }
    }
  }

  return [...new Set([...zKursu.keys(), ...kontynuacje])].map((uci) => {
    const san = wykonaj(odtworz({ ruchy }), uci).san
    const od = poczatek ? `${poczatek} ${san}` : san
    // linie o tej samej nazwie mają wspólną liczbę partii, więc każdą nazwę liczymy raz
    const nazwy = new Map(linie.filter((l) => l.ruchy === od || l.ruchy.startsWith(`${od} `)).map((l) => [l.nazwa, ilePartii(l)]))
    const partie = [...nazwy.values()].reduce((a, b) => a + b, 0)
    const k = zKursu.get(uci)
    return { ruch: { uci, san, dlaczego: k?.dlaczego ?? opisRuchu(fen, san), ...(k && { kurs: k.kurs }) }, waga: k ? Infinity : partie }
  }).sort((a, b) => (a.waga === b.waga ? 0 : b.waga - a.waga)).map((x) => x.ruch)
}

export async function sprawdzTeorie(s: Silnik, k: Ksiazka, linie: Linia[], kursy: Kurs[], p: Partia, wciaz = () => true): Promise<Teoria> {
  const ruchy = p.ruchy.map((r) => r.uci)
  const { nr, kontynuacje } = zejscie(k, ruchy)
  const debiut = nazwaDebiutu(k, { ruchy: ruchy.slice(0, nr) })
  if (nr >= ruchy.length || !kontynuacje.length) return { kto: 'koniec', nr, debiut, ruchy: [] }
  if ((nr % 2 === 0 ? 'w' : 'b') !== p.kolorGracza) return { kto: 'rywal', nr, debiut, ruchy: [] }

  const pozycja = { ruchy: ruchy.slice(0, nr) }
  const przed = analizaPrzed(s, pozycja)
  const dobre: RuchTeorii[] = []
  for (const r of uporzadkuj(pozycja.ruchy, kontynuacje, p.kolorGracza, linie, kursy).slice(0, ILU_KANDYDATOW)) {
    if (!wciaz()) throw new Error('przerwane')
    if ((await ocenRuch(s, k, pozycja, r.uci, przed)).strata < MAKS_STRATA) dobre.push(r)
  }
  return { kto: 'gracz', nr, debiut, ruchy: dobre }
}

/**
 * Miejsce zejścia trafia do powtórek, raz na pozycję. Powtórzone w kolejnej partii wraca od razu.
 * Zwraca id karty albo null, gdy nie ma czego powtarzać.
 */
export function dodajDoPowtorek(m: Magazyn, p: Partia, t: Teoria): string | null {
  const zagrany = p.ruchy[t.nr]
  // bez oceny = ruch nie był wyborem gracza (np. partia zaczęta z pozycji z lekcji)
  if (t.kto !== 'gracz' || !t.ruchy.length || !zagrany?.ocena) return null
  const fen = odtworz({ ruchy: p.ruchy.slice(0, t.nr).map((r) => r.uci) }).fen()
  const lista = wczytajBledy(m)
  const teoria = { debiut: t.debiut, ruchy: t.ruchy }

  const znana = lista.find((b) => b.teoria && epd(b.fen) === epd(fen))
  if (znana) {
    if (znana.partiaId !== p.id) zapiszWynik(m, znana.id, false)
    return znana.id
  }
  // ten sam ruch mógł już trafić na listę jako błąd: jedna karta wystarczy
  const jakoBlad = lista.find((b) => b.partiaId === p.id && b.fen === fen && b.uci === zagrany.uci)
  if (jakoBlad) {
    zapiszBledy(m, lista.map((b) => (b === jakoBlad ? { ...b, teoria } : b)))
    return jakoBlad.id
  }
  const { ocena } = zagrany
  const id = `teoria:${epd(fen)}`
  zapiszBledy(m, [{
    id, partiaId: p.id, data: new Date().toISOString(), fen, uci: zagrany.uci, san: zagrany.san,
    najlepszyRuch: t.ruchy[0].uci, kara: ocena.kara, etykieta: ocena.etykieta as Etykieta, strata: ocena.strata, teoria,
  }, ...lista])
  return id
}
