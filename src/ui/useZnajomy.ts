import { useEffect, useRef, useState } from 'react'
import type { Partia } from '../logika/partia'
import { scal, stanZ } from '../logika/znajomi'
import { polacz, type Lacze } from '../siec/lacze'

/** po tylu sekundach bez sygnału uznajemy, że rywala nie ma */
const CISZA = 12

interface Na {
  zmien: (f: (p: Partia) => Partia) => void
  rewanz: (p: Partia) => void
  przerwana: () => void
  blad: (e: string) => void
}

/** Utrzymuje połączenie z rywalem i wysyła mu każdą zmianę mojej partii. */
export function useZnajomy(partia: Partia, na: Na) {
  const [lacze, setLacze] = useState<Lacze | null>(null)
  const [siec, setSiec] = useState(false)
  const [nieobecny, setNieobecny] = useState(0)
  const widziany = useRef(Date.now())
  const teraz = useRef(partia)
  teraz.current = partia
  const akcje = useRef(na)
  akcje.current = na
  /** kliknięte „Przerwij”: od tej chwili każdy wysłany stan to mówi */
  const przerywam = useRef(false)
  const kod = partia.znajomy?.kod
  const rola = partia.znajomy?.rola

  useEffect(() => {
    if (!kod || !rola) return
    let aktualne = true
    let l: Lacze | undefined
    widziany.current = Date.now()
    polacz(kod, rola, {
      siec: (jest) => { if (aktualne) setSiec(jest) },
      zyje: () => { widziany.current = Date.now(); if (aktualne) setNieobecny(0) },
      stan: (s) => {
        if (!aktualne) return
        const w = scal(teraz.current, s)
        if (w.nowa) { aktualne = false; return akcje.current.rewanz(w.nowa) }
        if (w.przerwana) { aktualne = false; return akcje.current.przerwana() }
        akcje.current.zmien((p) => scal(p, s).partia ?? p)
      },
    }).then((x) => {
      if (!aktualne) {
        // wyjście po „Przerwij”, zanim łącze było gotowe: najpierw dokończ wysyłkę
        if (przerywam.current) x.wyslij(stanZ(teraz.current, true))
        return x.zamknij()
      }
      l = x
      setLacze(x)
    }, () => akcje.current.blad('Nie udało się połączyć ze znajomym.'))
    const t = setInterval(() => {
      const s = Math.floor((Date.now() - widziany.current) / 1000)
      setNieobecny(s >= CISZA ? s : 0)
    }, 1000)
    return () => { aktualne = false; clearInterval(t); l?.zamknij(); setLacze(null) }
  }, [kod, rola])

  // zegar tyka 10 razy na sekundę, więc nie liczy się jako zmiana
  const zmiana = partia.znajomy ? JSON.stringify({ ...stanZ(partia), zegar: null }) : ''
  useEffect(() => { if (lacze && zmiana) lacze.wyslij(stanZ(teraz.current, przerywam.current)) }, [lacze, zmiana])

  const przerwij = () => {
    przerywam.current = true
    lacze?.wyslij(stanZ(teraz.current, true))
  }
  return { siec, nieobecny, przerwij }
}
