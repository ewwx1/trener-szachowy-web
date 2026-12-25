import { useEffect, useMemo, useState } from 'react'
import { MIN_DECYZJI, SIATKA_ELO, szacujElo, zsumuj } from '../logika/elo'
import { NAZWY, type Etykieta } from '../logika/ocena'
import { szacunekChessCom, wynikPartii, type Partia, type SzacunekElo } from '../logika/partia'
import { cofnieteBledy, decyzje, podsumuj } from '../logika/podsumowanie'
import type { Bot } from '../silniki/przegladarka'
import { Licznik } from './Licznik'
import { Znaczek } from './Znaczek'

const KOLEJNOSC: Etykieta[] = ['genialny', 'swietny', 'najlepszy', 'bardzoDobry', 'dobry', 'ksiazkowy', 'niedokladnosc', 'blad', 'grubyBlad', 'przeoczenie']

interface Props {
  partia: Partia
  bot: Bot
  botGotowy: boolean
  zapiszElo: (e: SzacunekElo | null, slad?: number[]) => void
}

export function Podsumowanie({ partia, bot, botGotowy, zapiszElo }: Props) {
  const s = useMemo(() => podsumuj(partia), [partia.ruchy, partia.cofniete]) // eslint-disable-line react-hooks/exhaustive-deps
  const [postep, setPostep] = useState(0)
  const [awaria, setAwaria] = useState(false)

  useEffect(() => {
    if (partia.elo !== undefined || !botGotowy) return
    let aktualne = true
    void (async () => {
      const d = decyzje(partia)
      if (d.length < MIN_DECYZJI) return zapiszElo(null)
      const log: number[][] = []
      for (const [i, { fen, uci }] of d.entries()) {
        log.push(await bot.logSzanse(fen, uci, SIATKA_ELO))
        if (!aktualne) return
        setPostep((i + 1) / d.length)
      }
      zapiszElo(szacujElo(log), zsumuj(log))
    })().catch(() => { if (aktualne) setAwaria(true) })
    return () => { aktualne = false }
  }, [partia.id, partia.elo, botGotowy]) // eslint-disable-line react-hooks/exhaustive-deps

  const w = wynikPartii(partia)!
  const wygrana = w.wynik === '1/2-1/2' ? null : (w.wynik === '1-0') === (partia.kolorGracza === 'w')

  return (
    <section className="podsumowanie" data-elo={partia.elo === undefined ? '' : partia.elo ? partia.elo.elo : 'brak'} aria-label="Podsumowanie partii">
      <h2>{wygrana === null ? 'Remis' : wygrana ? 'Wygrana' : 'Przegrana'} <small>{w.wynik}, {w.powod}</small></h2>
      <div className="liczby">
        <div>
          {partia.elo ? <><b>ok. <Licznik wartosc={szacunekChessCom(partia.elo.elo)} od={100} /></b><small>Elo za tę partię, skala chess.com (możliwe {szacunekChessCom(partia.elo.od)}-{szacunekChessCom(partia.elo.do)})</small></>
            : partia.elo === null ? <><b>?</b><small>Za mało Twoich ruchów na szacunek Elo</small></>
              : awaria ? <><b>?</b><small>Nie udało się policzyć Elo</small></>
                : <><b>{Math.round(postep * 100)}%</b><small>Liczę Elo za tę partię...</small></>}
        </div>
        <div><b>{s.dokladnosc === null ? '?' : <><Licznik wartosc={Math.round(s.dokladnosc)} od={0} />%</>}</b><small>średnia dokładność ruchów{cofnieteBledy(partia).length > 0 && ', razem z cofniętymi błędami'}</small></div>
      </div>
      <ul className="etykiety">
        {KOLEJNOSC.filter((e) => s.liczby[e]).map((e, i) => <li key={e} style={{ '--nr': i } as React.CSSProperties}><Znaczek etykieta={e} /> {NAZWY[e]} <b>{s.liczby[e]}</b></li>)}
      </ul>
    </section>
  )
}
