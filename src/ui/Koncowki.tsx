// Dział „Końcówki”: wszystkie pozycje w trzech grupach, do grania poza planem nauki.
import { useState } from 'react'
import { CELE, GRUPY, KONCOWKI, type Koncowka as Pozycja } from '../logika/koncowki'
import { wczytajNauke } from '../logika/plan'
import { Koncowka } from './Koncowka'
import { Tablica } from './Menu'
import { Naglowek, type Silniki } from './wspolne'

export function Koncowki({ s, onMenu }: { s: Silniki | null; onMenu: () => void }) {
  const [wybrana, setWybrana] = useState<Pozycja | null>(null)
  const otworz = (k: Pozycja | null) => { setWybrana(k); window.scrollTo(0, 0) }
  if (wybrana && s) return <Koncowka s={s} start={wybrana} powrot="Lista końcówek" wroc={() => otworz(null)} onMenu={onMenu} />
  const wyniki = wczytajNauke(localStorage).koncowki ?? {}
  return (
    <>
      <Naglowek tytul="Końcówki" onMenu={onMenu} />
      <main className="lista koncowki">
        {GRUPY.map(([grupa, nazwa]) => (
          <section key={grupa} className="karta">
            <h2>{nazwa}</h2>
            <ul>
              {KONCOWKI.filter((k) => k.grupa === grupa).map((k) => (
                <li key={k.id}>
                  <button data-koncowka={k.id} disabled={!s} onClick={() => otworz(k)}>
                    <Tablica fen={k.fen} kolor={k.fen.split(' ')[1] as 'w' | 'b'} />
                    <span><b>{k.nazwa}</b><small>{CELE[k.cel]}{wyniki[k.id] && ` Zaliczone ${wyniki[k.id].ok} z ${wyniki[k.id].razem}.`}</small></span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </main>
    </>
  )
}
