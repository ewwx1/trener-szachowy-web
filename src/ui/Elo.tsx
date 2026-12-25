import { useEffect, useState } from 'react'
import { MIN_DECYZJI, SIATKA_ELO, szacujElo, szacujZPartii, zsumuj } from '../logika/elo'
import { szacunekChessCom, wynikPartii, type Partia, type SzacunekElo } from '../logika/partia'
import { decyzje } from '../logika/podsumowanie'
import { uzupelnijPartie, wczytajPartie } from '../logika/zapis'
import type { Bot } from '../silniki/przegladarka'
import type { Silniki } from './wspolne'

interface Zywe { ruchow: number; szacunek: SzacunekElo | null }

const zakres = (e: SzacunekElo) => `${szacunekChessCom(e.od)}-${szacunekChessCom(e.do)}`

/** Prognoza Elo po każdym ruchu gracza, tylko z tej partii. Szanse są w pamięci bota, więc dochodzi jeden ruch. */
export function useEloNaZywo(s: Silniki, partia: Partia, wolne: boolean): Zywe {
  const [stan, setStan] = useState<Zywe>({ ruchow: 0, szacunek: null })
  useEffect(() => {
    if (!wolne || !s.botGotowy) return
    let aktualne = true
    void (async () => {
      const d = decyzje(partia)
      const log: number[][] = []
      for (const { fen, uci } of d) {
        log.push(await s.bot.logSzanse(fen, uci, SIATKA_ELO))
        if (!aktualne) return
      }
      setStan({ ruchow: d.length, szacunek: szacujElo(log) })
    })().catch(() => {}) // brak prognozy nie może przeszkodzić w grze
    return () => { aktualne = false }
  }, [Math.floor((partia.ruchy.length + (partia.kolorGracza === 'w' ? 1 : 0)) / 2), partia.cofniete?.length, wolne, s.botGotowy]) // eslint-disable-line react-hooks/exhaustive-deps
  return stan
}

export function EloNaZywo({ stan }: { stan: Zywe }) {
  const e = stan.szacunek
  return (
    <div className="elo-zywe" data-ruchow={stan.ruchow} data-elo={e ? szacunekChessCom(e.elo) : ''} title="Prognoza tylko z ruchów tej partii, skala chess.com. Zakres pokazuje, jak bardzo jest niepewna.">
      {e ? <><b>ok. {szacunekChessCom(e.elo)}</b><small>Elo tej partii ({zakres(e)})</small></>
        : <small>Elo tej partii<br />po {MIN_DECYZJI} ruchach</small>}
    </div>
  )
}

/** Ile ostatnich partii składa się na poziom: starsze mówią o graczu, którym już nie jesteś. */
const ILE_PARTII = 20

/** Poziom ze wszystkich ostatnich partii. Brakujące dane starszych partii dolicza w tle. */
export function Poziom({ bot }: { bot: Bot | null }) {
  const [partie, setPartie] = useState(() => wczytajPartie(localStorage))
  const skonczone = partie.filter((p) => p.elo !== null && wynikPartii(p)).slice(0, ILE_PARTII)
  const brakuje = skonczone.filter((p) => !p.slad).length

  useEffect(() => {
    if (!bot || !brakuje) return
    let aktualne = true
    void (async () => {
      for (const p of skonczone.filter((x) => !x.slad)) {
        const d = decyzje(p)
        const log: number[][] = []
        if (d.length >= MIN_DECYZJI) for (const { fen, uci } of d) {
          log.push(await bot.logSzanse(fen, uci, SIATKA_ELO))
          if (!aktualne) return
        }
        const elo = szacujElo(log)
        uzupelnijPartie(localStorage, p.id, { elo, slad: elo ? zsumuj(log) : undefined })
        setPartie(wczytajPartie(localStorage))
      }
    })().catch(() => {})
    return () => { aktualne = false }
  }, [bot]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!skonczone.length) return null
  const gotowe = skonczone.filter((p) => p.slad)
  const e = szacujZPartii(gotowe.map((p) => p.slad!))
  return (
    <section className="karta poziom" data-partii={gotowe.length} data-elo={e ? szacunekChessCom(e.elo) : ''}>
      <div>
        <h2>Twój poziom</h2>
        <p className="uwaga">{e ? `Z ${gotowe.length === 1 ? 'jednej partii' : `${gotowe.length} ostatnich partii`}, skala chess.com. ${gotowe.length < 5 ? 'Każda kolejna zawęża zakres.' : ''}` : 'Liczę z zapisanych partii.'}{brakuje > 0 && ` Zostało do policzenia: ${brakuje}.`}</p>
      </div>
      {e && <p className="poziom-liczba"><b>ok. {szacunekChessCom(e.elo)}</b><small>{zakres(e)}</small></p>}
    </section>
  )
}
