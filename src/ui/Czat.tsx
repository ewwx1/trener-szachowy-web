import { useEffect, useRef, useState } from 'react'
import type { Wiadomosc } from '../logika/partia'

const GOTOWE = ['Powodzenia!', 'Dobry ruch!', 'Ups...', 'Dzięki za grę', '👍']

export function Czat({ lista, wyslij }: { lista: Wiadomosc[]; wyslij: (tekst: string) => void }) {
  const [tekst, setTekst] = useState('')
  const okno = useRef<HTMLUListElement>(null)
  useEffect(() => { if (okno.current) okno.current.scrollTop = okno.current.scrollHeight }, [lista.length])
  return (
    <section className="czat" aria-label="Czat">
      {lista.length > 0 && (
        <ul ref={okno} aria-live="polite">
          {lista.map((w) => <li key={`${w.moja}${w.n}`}><b>{w.moja ? 'Ty' : 'Znajomy'}:</b> {w.tekst}</li>)}
        </ul>
      )}
      <div className="gotowe">{GOTOWE.map((g) => <button key={g} onClick={() => wyslij(g)}>{g}</button>)}</div>
      <form onSubmit={(e) => { e.preventDefault(); const t = tekst.trim(); if (t) { wyslij(t); setTekst('') } }}>
        <input type="text" value={tekst} maxLength={200} onChange={(e) => setTekst(e.target.value)} placeholder="Napisz wiadomość" aria-label="Wiadomość do znajomego" />
        <button type="submit" disabled={!tekst.trim()}>Wyślij</button>
      </form>
    </section>
  )
}
