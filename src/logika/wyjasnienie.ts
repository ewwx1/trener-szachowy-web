// Wyjaśnienie błędu słowami. Każde zdanie wynika z linii Stockfisha odtworzonej na planszy; gdy linia nic nie dowodzi, mówimy to wprost.
import { Chess, type PieceSymbol } from 'chess.js'
import { BIERNIK, kroki, lista, motywLinii, type Motyw } from './motyw'
import { opisRuchu } from './opis'
import { WARTOSC, wykonaj, zyskNaPolu } from './szachy'

export interface DaneBledu {
  najlepszyRuch: string
  kara: string | null
  strata: number
  /** linia silnika od najlepszego ruchu */
  linia?: string[]
  /** linia silnika od odpowiedzi rywala na zagrany ruch */
  liniaKary?: string[]
}

export interface Wyjasnienie { skutek: string; lepiej: string; motyw: string | null }

const PO_ILU = 7

/** Co strona na ruchu zdobywa w linii, liczone w ostatnim spokojnym miejscu. `oddane`: figura, którą rywal zbił tuż przed linią. */
export function zdobycz(fen: string, pv: string[], oddane?: PieceSymbol): { netto: number; co: string } | null {
  const k = kroki(fen, pv.slice(0, PO_ILU + 1))
  let ile = 0
  for (let i = 1; i <= Math.min(k.length, PO_ILU); i++) {
    const nast = k[i]?.m
    const spokojnie = nast ? !nast.captured && !nast.promotion : zyskNaPolu(new Chess(k[i - 1].po), k[i - 1].m.to) === 0
    if (spokojnie) ile = i
  }
  if (!ile) return null
  const moje: PieceSymbol[] = [], rywala: PieceSymbol[] = oddane ? [oddane] : []
  let netto = 0
  k.slice(0, ile).forEach(({ m }, i) => {
    if (m.captured) (i % 2 ? rywala : moje).push(m.captured)
    if (m.promotion) netto += (i % 2 ? -1 : 1) * (WARTOSC[m.promotion] - 1)
  })
  // równe wymiany się znoszą
  for (const f of [...rywala]) if (moje.includes(f)) { moje.splice(moje.indexOf(f), 1); rywala.splice(rywala.indexOf(f), 1) }
  const suma = (x: PieceSymbol[]) => x.reduce((s, f) => s + WARTOSC[f], 0)
  const zBicia = suma(moje) - suma(rywala)
  netto += zBicia
  if (netto <= 0) return { netto, co: '' }
  // zysk bierze się z promocji, nie z bicia
  if (zBicia <= 0) return { netto, co: 'figurę z promocji pionka' }
  return { netto, co: ile_(moje) + (rywala.length ? ` za ${ile_(rywala)}` : '') }
}

const LICZBA: Partial<Record<PieceSymbol, string>> = { p: 'pionki', n: 'skoczki', b: 'gońce', r: 'wieże' }
/** np. "hetmana i 2 pionki" */
function ile_(f: PieceSymbol[]): string {
  const rodzaje = (['q', 'r', 'b', 'n', 'p'] as const).filter((x) => f.includes(x))
  return lista(rodzaje.map((x) => { const n = f.filter((y) => y === x).length; return n === 1 || !LICZBA[x] ? BIERNIK[x] : n < 5 ? `${n} ${LICZBA[x]}` : `${n} pionków` }))
}

const wielka = (s: string) => s[0].toUpperCase() + s.slice(1)
const jestMatem = (m: Motyw | null) => !!m && (m.klucz.startsWith('mate') || m.klucz === 'backRankMate')
const sany = (fen: string, pv: string[]) => kroki(fen, pv).map((k) => k.m.san).join(' ')

function zbadaj(fen: string, uci: string, d: DaneBledu) {
  const gra = new Chess(fen)
  const ruch = wykonaj(gra, uci)
  const po = gra.fen()
  const linia = d.linia?.[0] === d.najlepszyRuch ? d.linia : [d.najlepszyRuch]
  const liniaKary = d.liniaKary?.length ? d.liniaKary : d.kara ? [d.kara] : []
  const mojZysk = zdobycz(fen, linia)
  const zyskRywala = liniaKary.length ? zdobycz(po, liniaKary, ruch.captured) : null
  const mMoj = motywLinii(fen, linia)
  const mRywala = motywLinii(po, liniaKary)
  // zdobycz rywala jest skutkiem ruchu tylko wtedy, gdy najlepszy ruch jej unikał
  const traci = !!zyskRywala && zyskRywala.netto > 0 && zyskRywala.netto > -(mojZysk?.netto ?? 0)
  const zyskuje = !!mojZysk && mojZysk.netto > 0 && mojZysk.netto > -(zyskRywala?.netto ?? 0)
  return {
    ruch, po, linia, liniaKary, mojZysk, zyskRywala,
    traci: traci && !!zyskRywala.co, zyskuje: zyskuje && !!mojZysk.co,
    motywMoj: jestMatem(mMoj) || zyskuje ? mMoj : null,
    motywRywala: jestMatem(mRywala) || traci ? mRywala : null,
  }
}

export function wyjasnij(fen: string, uci: string, d: DaneBledu): Wyjasnienie {
  const b = zbadaj(fen, uci, d)
  const san = b.ruch.san
  const kara = b.liniaKary.length ? sany(b.po, b.liniaKary.slice(0, 1)) : null
  const zdanie = (m: Motyw | null) => (m ? ` ${wielka(m.opis)}.` : '')

  let skutek: string
  if (jestMatem(b.motywRywala)) skutek = `Po ${san} rywal ma ${b.motywRywala!.opis}: ${sany(b.po, b.liniaKary)}.`
  else if (b.traci) skutek = `Po ${san} rywal gra ${kara} i zdobywa ${b.zyskRywala!.co}.${zdanie(b.motywRywala)}`
  else if (jestMatem(b.motywMoj) || b.zyskuje) skutek = `${san} przepuszcza okazję.`
  else skutek = `${san} ${b.zyskRywala && b.zyskRywala.netto <= 0 ? 'nie traci od razu materiału, tylko pogarsza pozycję' : 'pogarsza pozycję'}.${kara ? ` Najmocniejsza odpowiedź to ${kara}. ${opisRuchu(b.po, kara)}` : ''}`

  const lepszy = sany(fen, b.linia.slice(0, 1))
  let lepiej = `Lepsze było ${lepszy}.`
  if (jestMatem(b.motywMoj)) lepiej += ` Daje ${b.motywMoj!.opis}: ${sany(fen, b.linia)}.`
  else if (b.zyskuje) lepiej += ` Zdobywa ${b.mojZysk!.co}.${zdanie(b.motywMoj)}`
  else lepiej += ` ${opisRuchu(fen, lepszy)}${b.traci && b.mojZysk && b.mojZysk.netto >= 0 ? ' W linii silnika nic wtedy nie tracisz.' : ''}`

  return { skutek: `${skutek} Kosztuje to ${Math.round(d.strata * 100)} pkt proc. szans.`, lepiej, motyw: b.motywMoj?.klucz ?? b.motywRywala?.klucz ?? null }
}

/** Motyw do ćwiczenia po tym błędzie: przeoczona szansa, potem to, na co pozwolił ruch, na końcu sama końcówka. */
export function motywBledu(b: { fen: string; uci: string } & DaneBledu): string | null {
  const z = zbadaj(b.fen, b.uci, b)
  const m = z.motywMoj?.klucz ?? z.motywRywala?.klucz
  if (m) return m
  const figury = new Chess(b.fen).board().flat().reduce((s, f) => s + (f && f.type !== 'p' && f.type !== 'k' ? WARTOSC[f.type] : 0), 0)
  return figury <= 13 ? 'endgame' : null
}
