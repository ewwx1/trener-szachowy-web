import { zeStanu, type Stan } from '../logika/znajomi'
import type { Partia } from '../logika/partia'
import { polacz, type Lacze } from './lacze'

/** Czeka na grę o podanym kodzie i zwraca partię dla dołączającego. */
export async function dolacz(kod: string, eloBota: number): Promise<Partia> {
  const gracz = crypto.randomUUID()
  let lacze: Lacze | undefined
  let gra: Stan | undefined
  let zajete = false
  let siec = false
  let koniec: () => void = () => {}
  const czekaj = new Promise<void>((ok) => {
    let limit = setTimeout(ok, 12_000)
    // po znalezieniu gry chwila na sprawdzenie, czy ktoś już nie zajął drugiego miejsca
    koniec = () => { clearTimeout(limit); limit = setTimeout(ok, 1500) }
  })
  lacze = await polacz(kod, 'b', {
    stan: (s) => { if (!gra) koniec(); gra = s },
    moje: (s) => { if (s.gracz !== gracz) zajete = true },
    siec: (jest) => { siec ||= jest },
  })
  await czekaj
  lacze.zamknij()
  if (zajete) throw new Error('Ten kod jest już zajęty przez dwóch graczy. Poproś o nowy.')
  if (!gra) throw new Error(siec ? 'Nie ma gry o takim kodzie. Sprawdź litery i czy znajomy ma otwartą planszę.' : 'Brak połączenia z serwerem. Sprawdź internet i spróbuj ponownie.')
  return zeStanu(kod, gracz, gra, eloBota)
}
