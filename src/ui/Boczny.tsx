import { doPowtorki, karty } from '../logika/powtorki'
import { wczytajBledy } from '../logika/zapis'
import { widoczne } from '../logika/kursy'
import { Ikona, type NazwaIkony } from './Ikona'

export type Dzialy = 'start' | 'menu' | 'nauka' | 'koncowki' | 'naslepo' | 'zadania' | 'debiuty' | 'bledy' | 'tablica'

/** Ile rzeczy czeka dziś na powtórkę. */
export function zalegle() {
  const k = karty(localStorage)
  const ids = [...widoczne(localStorage).flatMap((x) => x.warianty.map((w) => w.id)), ...Object.keys(k).filter((id) => id.startsWith('baza:'))]
  return {
    bledy: wczytajBledy(localStorage).filter((b) => !k[b.id] || doPowtorki(k[b.id])).length,
    debiuty: ids.filter((id) => doPowtorki(k[id])).length,
  }
}

const POZYCJE: [Dzialy, NazwaIkony, string][] = [
  ['menu', 'graj', 'Graj'], ['nauka', 'nauka', 'Nauka'], ['koncowki', 'koncowki', 'Końcówki'], ['naslepo', 'naslepo', 'Na ślepo'], ['zadania', 'zadania', 'Zadania'], ['debiuty', 'debiuty', 'Debiuty'], ['bledy', 'bledy', 'Moje błędy'], ['tablica', 'analiza', 'Analiza'],
]

/** Stały pasek działów po lewej, na szerokim ekranie. */
export function Boczny({ aktywny, gotowe, idz, ustawienia }: { aktywny: Dzialy; gotowe: boolean; idz: (d: Dzialy) => void; ustawienia: () => void }) {
  const ile: Partial<Record<Dzialy, number>> = zalegle()
  return (
    <nav className="boczny" aria-label="Działy">
      <button className="logo" aria-current={aktywny === 'start' ? 'page' : undefined} onClick={() => idz('start')}><Ikona nazwa="graj" /><span>Trener szachowy</span></button>
      {POZYCJE.map(([d, ikona, nazwa]) => (
        <button key={d} aria-current={aktywny === d ? 'page' : undefined} disabled={d === 'tablica' && !gotowe} onClick={() => idz(d)}>
          <Ikona nazwa={ikona} /><span>{nazwa}</span>{!!ile[d] && <em aria-label={`do powtórki: ${ile[d]}`}>{ile[d]}</em>}
        </button>
      ))}
      <button className="dol" onClick={ustawienia}><Ikona nazwa="ustawienia" /><span>Ustawienia</span></button>
    </nav>
  )
}
