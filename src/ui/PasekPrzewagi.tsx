import { szansa, type Wynik } from '../logika/ocena'

export function PasekPrzewagi({ wynik, odwrocony, napis }: { wynik: Wynik; odwrocony: boolean; napis?: string }) {
  const biale = Math.round(szansa(wynik) * 1000) / 10
  const opis = napis ?? (wynik.mate !== undefined
    ? `M${Math.abs(wynik.mate)}`
    : `${wynik.cp > 0 ? '+' : ''}${(wynik.cp / 100).toFixed(1)}`)
  return (
    <div className={`pasek${odwrocony ? ' odwrocony' : ''}`} title={`Ocena dla białych: ${opis}`}>
      <div className="pasek-biale" style={{ transform: `scaleY(${biale / 100})` }} />
      <span>{opis}</span>
    </div>
  )
}
