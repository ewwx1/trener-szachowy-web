import { useEffect, useState } from 'react'
import { KURSY } from '../dane/debiuty'
import type { Ksiazka } from '../logika/ksiazka'
import { NAZWY } from '../logika/ocena'
import { bezOceny, wynikPartii, type Partia } from '../logika/partia'
import { dodajDoPowtorek, sprawdzTeorie, type Teoria as Wynik } from '../logika/teoria'
import { epd, odtworz } from '../logika/szachy'
import { usunBlad, wczytajBledy } from '../logika/zapis'
import type { Sedzia } from '../silniki/przegladarka'
import { useBaza } from './Baza'
import { Znaczek } from './Znaczek'

interface Props { sf: Sedzia | null; ksiazka: Ksiazka; partia: Partia; zapisz: (t: Wynik) => void; pokaz?: () => void }

const numer = (i: number) => `${Math.floor(i / 2) + 1}${i % 2 ? '...' : '.'}`

/** Liczy zejście z teorii, gdy partia go jeszcze nie ma, i dodaje je do powtórek. */
export function useTeoria(sf: Sedzia | null, ksiazka: Ksiazka | null, partia: Partia | undefined, zapisz: (t: Wynik) => void) {
  const baza = useBaza()
  const [awaria, setAwaria] = useState(false)
  const trzeba = !!partia && !partia.teoria && partia.ruchy.length > 0 && !!wynikPartii(partia) && !bezOceny(partia)
  useEffect(() => {
    if (!trzeba || !sf || !ksiazka || !baza) return
    let aktualne = true
    sprawdzTeorie(sf, ksiazka, baza.linie, KURSY, partia, () => aktualne).then((w) => {
      if (!aktualne) return
      dodajDoPowtorek(localStorage, partia, w)
      zapisz(w)
    }).catch(() => { if (aktualne) setAwaria(true) })
    return () => { aktualne = false }
  }, [sf, ksiazka, baza, trzeba, partia?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  return awaria
}

/** Po partii: gdzie skończyła się teoria debiutu. Własne zejście samo trafia do powtórek. */
export function Teoria({ sf, ksiazka, partia, zapisz, pokaz }: Props) {
  const awaria = useTeoria(sf, ksiazka, partia, zapisz)
  const [, odswiez] = useState(0)
  const t = partia.teoria
  const skonczona = !!wynikPartii(partia) && partia.ruchy.length > 0

  if (!skonczona || awaria) return null
  if (!t) return <section className="teoria"><h3>Teoria debiutu</h3><p className="uwaga">Sprawdzam...</p></section>

  const zagrany = partia.ruchy[t.nr]
  const odpowiedz = partia.ruchy[t.nr + 1]
  const ocena = zagrany?.ocena
  const karta = t.kto === 'gracz' && t.ruchy.length > 0
    ? wczytajBledy(localStorage).find((b) => b.teoria && epd(b.fen) === epd(odtworz({ ruchy: partia.ruchy.slice(0, t.nr).map((r) => r.uci) }).fen())) : undefined
  const [polecany, ...inne] = t.ruchy

  return (
    <section className="teoria" data-kto={t.kto} data-nr={t.nr}>
      <h3>Teoria debiutu</h3>
      {t.debiut && <p className="uwaga">{t.debiut}</p>}
      {t.kto === 'koniec' && <p>Nikt nie zszedł z teorii: baza kończy się po {Math.ceil(t.nr / 2)}. ruchu.</p>}
      {t.kto === 'rywal' && <p>Z teorii zszedł bot: <b>{numer(t.nr)}{zagrany.san}</b>.{odpowiedz?.ocena && <> Twoja odpowiedź <b>{odpowiedz.san}</b>: {NAZWY[odpowiedz.ocena.etykieta].toLowerCase()} <Znaczek etykieta={odpowiedz.ocena.etykieta} /></>}</p>}
      {t.kto === 'gracz' && (
        <>
          <p>Zszedłeś z teorii ruchem <b>{numer(t.nr)}{zagrany.san}</b>{ocena && <> <Znaczek etykieta={ocena.etykieta} /></>}</p>
          {polecany ? (
            <>
              <p>Gra się tu <b>{polecany.san}</b>{inne.length > 0 && <> albo {inne.map((r) => r.san).join(', ')}</>}. {polecany.dlaczego}</p>
              {polecany.kurs && <p className="uwaga">Z kursu: {polecany.kurs}.</p>}
              {ocena && ocena.strata < 0.05 && <p className="uwaga">Twój ruch nie był zły, tylko mniej znany.</p>}
            </>
          ) : <p className="uwaga">Znane ruchy z bazy są tu według silnika słabe, więc nie ma czego powtarzać.</p>}
          <div className="przyciski">
            {pokaz && <button onClick={pokaz}>Pokaż na planszy</button>}
            {karta && <button onClick={() => { usunBlad(localStorage, karta.id); odswiez((n) => n + 1) }}>Usuń z powtórek</button>}
          </div>
          {karta && <p className="dobrze">Dodane do powtórek.</p>}
        </>
      )}
    </section>
  )
}
