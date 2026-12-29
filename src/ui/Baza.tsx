import { useEffect, useMemo, useState } from 'react'
import { Chess } from 'chess.js'
import { ilePartii, jakoLekcja, napisOceny, numerowane, szukaj, type Linia, type Rodzaj } from '../logika/baza'
import { opisRuchu } from '../logika/opis'
import type { Wybor } from './Debiuty'

interface DaneBazy { zrodlo: string; partii: number; linie: Linia[] }
export interface Filtr { zapytanie: string; rodzaj: Rodzaj }

let pobrana: Promise<DaneBazy> | null = null
/** null = jeszcze się wczytuje, linie puste = brak pliku */
export function useBaza() {
  const [baza, setBaza] = useState<DaneBazy | null>(null)
  useEffect(() => {
    let aktualne = true
    pobrana ??= fetch(`${import.meta.env.BASE_URL}linie.json`).then((r) => { if (!r.ok) throw new Error(); return r.json() })
    pobrana.then((b) => { if (aktualne) setBaza(b) }, () => { pobrana = null; if (aktualne) setBaza({ zrodlo: '', partii: 0, linie: [] }) })
    return () => { aktualne = false }
  }, [])
  return baza
}

export function lekcjaZBazy(linia: Linia, kolor: 'w' | 'b'): Wybor {
  const gra = new Chess()
  const opisy = linia.ruchy.split(' ').map((san) => { const o = opisRuchu(gra.fen(), san); gra.move(san); return o })
  return { ...jakoLekcja(linia, kolor, opisy), linia }
}

export function WynikiPartii({ l }: { l: Linia }) {
  const razem = ilePartii(l)
  const p = l.partie!.map((x) => Math.round((100 * x) / razem))
  return (
    <div className="wyniki">
      <div role="img" aria-label={`Białe wygrały ${p[0]}%, remisy ${p[1]}%, czarne wygrały ${p[2]}%`}>
        {l.partie!.map((x, i) => <span key={i} style={{ flexGrow: x }} />)}
      </div>
      <small>Białe {p[0]}%, remis {p[1]}%, czarne {p[2]}% z {razem.toLocaleString('pl-PL')} partii pod tą nazwą{razem < 100 && ' (mało, traktuj ostrożnie)'}</small>
    </div>
  )
}

const RODZAJE: [Rodzaj, string][] = [['wszystkie', 'Wszystkie'], ['gambity', 'Gambity'], ['e4', '1.e4'], ['d4', '1.d4'], ['inne', 'Inne']]
const PORCJA = 40

export function Baza({ baza, filtr, zmien, wybierz }: { baza: DaneBazy | null; filtr: Filtr; zmien: (f: Filtr) => void; wybierz: (l: Linia) => void }) {
  const [ile, setIle] = useState(PORCJA)
  const wyniki = useMemo(() => szukaj(baza?.linie ?? [], filtr.zapytanie, filtr.rodzaj), [baza, filtr])
  const ustaw = (f: Partial<Filtr>) => { zmien({ ...filtr, ...f }); setIle(PORCJA) }
  if (!baza) return <p className="uwaga">Wczytuję bazę...</p>
  if (!baza.linie.length) return <p className="alarm">Brak bazy debiutów. Uruchom: npm run setup</p>
  return (
    <section className="baza">
      <input type="search" value={filtr.zapytanie} onChange={(e) => ustaw({ zapytanie: e.target.value })}
        placeholder="Szukaj: gambit królewski, Najdorf, C50, e4 e5 Nf3" aria-label="Szukaj debiutu" />
      <div className="rodzaje" role="radiogroup" aria-label="Rodzaj debiutu">
        {RODZAJE.map(([r, n]) => <button key={r} role="radio" aria-checked={filtr.rodzaj === r} className={filtr.rodzaj === r ? 'wybrany' : ''} onClick={() => ustaw({ rodzaj: r })}>{n}</button>)}
      </div>
      <p className="uwaga" data-wyniki={wyniki.length}>Linie: {wyniki.length}. Najczęstsze na górze, policzone z {baza.partii.toLocaleString('pl-PL')} partii ({baza.zrodlo}).</p>
      <div className="grupa">
        {wyniki.slice(0, ile).map((l) => (
          <button key={l.ruchy} onClick={() => wybierz(l)}>
            <span><b>{l.nazwa}</b><small>{l.eco}: {numerowane(l.ruchy)}</small></span>
            <span className="status">
              {ilePartii(l) > 0 && <small>pod tą nazwą: {ilePartii(l).toLocaleString('pl-PL')}</small>}
              {l.ocena !== undefined && <small>silnik {napisOceny(l.ocena)}</small>}
            </span>
          </button>
        ))}
      </div>
      {!wyniki.length && <p>Nic nie pasuje. Spróbuj krótszej nazwy, także po angielsku.</p>}
      {wyniki.length > ile && <button onClick={() => setIle(ile + 100)}>Pokaż więcej</button>}
    </section>
  )
}
