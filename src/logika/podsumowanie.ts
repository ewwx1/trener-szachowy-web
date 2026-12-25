// Podsumowanie partii gracza: dokładność, liczba ruchów każdej klasy, miejsca na lepszy ruch, szacunek Elo.
import { ZATRZYMUJACE, type Etykieta } from './ocena'
import type { Partia } from './partia'
import type { Ocena } from './sedzia'
import { odtworz } from './szachy'

/** Dokładność ruchu 0..100 wg wzoru Lichess (OCENA-RUCHOW.md, AccuracyPercent.fromWinPercents). */
export function dokladnoscRuchu(strata: number): number {
  if (strata <= 0) return 100
  return Math.max(0, Math.min(100, 103.1668100711649 * Math.exp(-0.04354415386753951 * strata * 100) - 3.166924740191411 + 1))
}

export interface LepszyRuch { od: number; uci: string; san: string; ocena: Ocena; cofniety: boolean }

const przedrostek = (p: Partia, i: number) => p.ruchy.slice(0, i).map((r) => r.uci).join(' ')
const jestGracza = (p: Partia, i: number) => (i % 2 === 0 ? 'w' : 'b') === p.kolorGracza

/** Cofnięte błędy: nie ma ich już w ruchach partii, a do dokładności się liczą. Ten sam błąd w tej samej pozycji raz. */
export function cofnieteBledy(p: Partia): { od: number; strata: number }[] {
  const widziane = new Set(p.ruchy.map((r, i) => `${przedrostek(p, i)}|${r.uci}`))
  return (p.cofniete ?? []).flatMap((c) => {
    const klucz = `${c.przed}|${c.uci}`
    if (!c.ocena || !ZATRZYMUJACE.includes(c.ocena.etykieta) || widziane.has(klucz)) return []
    widziane.add(klucz)
    return [{ od: c.od, strata: c.ocena.strata }]
  })
}

export function podsumuj(p: Partia) {
  const moje = p.ruchy.filter((r, i) => jestGracza(p, i) && r.ocena)
  const liczby = {} as Partial<Record<Etykieta, number>>
  for (const r of moje) liczby[r.ocena!.etykieta] = (liczby[r.ocena!.etykieta] ?? 0) + 1
  const straty = [...moje.map((r) => r.ocena!.strata), ...cofnieteBledy(p).map((c) => c.strata)]
  const dokladnosc = straty.length ? straty.reduce((s, x) => s + dokladnoscRuchu(x), 0) / straty.length : null

  const lepsze: LepszyRuch[] = []
  p.ruchy.forEach((r, od) => {
    if (jestGracza(p, od) && r.ocena && ZATRZYMUJACE.includes(r.ocena.etykieta)) lepsze.push({ od, uci: r.uci, san: r.san, ocena: r.ocena, cofniety: false })
  })
  // ruchy cofnięte pokazujemy, jeśli pozycja nadal należy do tej partii
  for (const c of p.cofniete ?? []) {
    if (c.ocena && ZATRZYMUJACE.includes(c.ocena.etykieta) && przedrostek(p, c.od) === c.przed &&
        !lepsze.some((l) => l.od === c.od && l.uci === c.uci)) lepsze.push({ od: c.od, uci: c.uci, san: c.san, ocena: c.ocena, cofniety: true })
  }
  lepsze.sort((a, b) => a.od - b.od)
  return { liczby, dokladnosc, lepsze, ruchow: moje.length }
}

/** Decyzje, które świadczą o sile: pierwszy wybór w każdej pozycji, bez ruchów po wskazówce i jedynych możliwych. */
export function decyzje(p: Partia): { fen: string; uci: string }[] {
  const widziane = new Set<string>()
  const wynik: { fen: string; uci: string }[] = []
  const dodaj = (przed: string, uci: string, wspomagany?: boolean) => {
    if (widziane.has(przed)) return
    widziane.add(przed)
    const gra = odtworz({ ruchy: przed ? przed.split(' ') : [] })
    if (!wspomagany && gra.moves().length > 1) wynik.push({ fen: gra.fen(), uci })
  }
  for (const c of p.cofniete ?? []) dodaj(c.przed, c.uci, c.wspomagany)
  p.ruchy.forEach((r, i) => { if (jestGracza(p, i)) dodaj(przedrostek(p, i), r.uci, r.wspomagany) })
  return wynik
}
