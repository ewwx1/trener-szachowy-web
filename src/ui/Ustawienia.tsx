import { createContext, useContext, useEffect, useRef, useSyncExternalStore } from 'react'
import { DOMYSLNE, MOTYWY, PLANSZE, type Opcje } from '../logika/opcje'
import { graj, ustawGlosnosc } from './dzwieki'
import { Segment } from './wspolne'

interface Kontekst { opcje: Opcje; zmien: (z: Partial<Opcje>) => void; otworz: () => void }
export const OpcjeKontekst = createContext<Kontekst>({ opcje: DOMYSLNE, zmien: () => {}, otworz: () => {} })
export const useOpcje = () => useContext(OpcjeKontekst)

const spokoj = matchMedia('(prefers-reduced-motion: reduce)')
/** Czy wolno animować: ustawienie aplikacji i ustawienie systemu. */
export function useRuchome() {
  const { opcje } = useOpcje()
  const bezRuchu = useSyncExternalStore((f) => { spokoj.addEventListener('change', f); return () => spokoj.removeEventListener('change', f) }, () => spokoj.matches)
  return opcje.animacje && !bezRuchu
}

const SKROTY: [string, string][] = [
  ['← →', 'Poprzedni i następny ruch. W „Moich błędach” → otwiera też następny błąd'], ['↑ ↓', 'Początek i koniec'],
  ['K, Q, R, B, N, P', 'Wybierz króla, hetmana, wieżę, gońca, skoczka, pionka. Po polsku: K, H, W, G, S, P'],
  ['Spacja', 'Następna taka sama figura'], ['Esc', 'Odznacz figurę'], ['X', 'Obróć planszę w partii'],
]

function Przelacznik({ nazwa, opis, wartosc, zmien }: { nazwa: string; opis?: string; wartosc: boolean; zmien: (w: boolean) => void }) {
  return (
    <label className="wiersz">
      <span><b>{nazwa}</b>{opis && <small>{opis}</small>}</span>
      <input type="checkbox" role="switch" checked={wartosc} onChange={(e) => zmien(e.target.checked)} />
    </label>
  )
}

export function Ustawienia({ zamknij }: { zamknij: () => void }) {
  const { opcje, zmien } = useOpcje()
  const okno = useRef<HTMLDialogElement>(null)
  useEffect(() => { if (!okno.current!.open) okno.current!.showModal() }, [])
  return (
    <dialog ref={okno} className="ustawienia" aria-labelledby="tytul-ustawien" onClose={zamknij}
      onClick={(e) => { if (e.target === okno.current) okno.current!.close() }}>
      <div>
        <header>
          <h2 id="tytul-ustawien">Ustawienia</h2>
          <button className="glowny" onClick={() => okno.current!.close()}>Gotowe</button>
        </header>
        <h3>Dźwięk</h3>
        <div className="lista-opcji">
          <Przelacznik nazwa="Dźwięki" opis="Grają też, gdy masz otwartą inną kartę" wartosc={opcje.dzwieki} zmien={(dzwieki) => zmien({ dzwieki })} />
          <label className="wiersz">
            <b>Głośność</b>
            <input type="range" min={5} max={100} step={5} disabled={!opcje.dzwieki} value={opcje.glosnosc}
              onChange={(e) => { const glosnosc = Number(e.target.value); zmien({ glosnosc }); ustawGlosnosc(glosnosc / 100); graj('ruch') }} />
          </label>
        </div>
        <h3>Partia</h3>
        <div className="lista-opcji">
          <Przelacznik nazwa="Premove" opis="Planowanie ruchów, gdy myśli rywal" wartosc={opcje.premove} zmien={(premove) => zmien({ premove })} />
          <Przelacznik nazwa="Zatrzymuj po błędzie" opis="Bot czeka po błędzie, grubym błędzie i przeoczeniu. Niedokładność jest tylko podkreślana" wartosc={opcje.zatrzymuj} zmien={(zatrzymuj) => zmien({ zatrzymuj })} />
          <Przelacznik nazwa="Licznik Elo" opis="Prognoza poziomu w trakcie partii, liczona z Twoich ruchów" wartosc={opcje.licznikElo} zmien={(licznikElo) => zmien({ licznikElo })} />
          <Przelacznik nazwa="Zawsze hetman" opis="Promocja bez pytania o figurę" wartosc={opcje.hetman} zmien={(hetman) => zmien({ hetman })} />
          <Przelacznik nazwa="Możliwe ruchy" opis="Kropki na polach po wybraniu figury" wartosc={opcje.legalne} zmien={(legalne) => zmien({ legalne })} />
          <Przelacznik nazwa="Współrzędne" wartosc={opcje.wspolrzedne} zmien={(wspolrzedne) => zmien({ wspolrzedne })} />
          <Przelacznik nazwa="Animacje" opis="Ruchy figur, bicie, szach, oceny, wygrana i przejścia między ekranami" wartosc={opcje.animacje} zmien={(animacje) => zmien({ animacje })} />
        </div>
        <h3>Tempo bota</h3>
        <Segment nazwa="Tempo bota" wartosc={opcje.tempoBota} zmien={(tempoBota) => zmien({ tempoBota })}
          opcje={[['szybko', 'Szybkie'], ['normalnie', 'Normalne'], ['ludzko', 'Spokojne']]} />
        <p className="uwaga">Bez zegara bot myśli najwyżej {{ szybko: '1,5 s', normalnie: '4 s', ludzko: '8 s' }[opcje.tempoBota]}. Z zegarem gospodaruje czasem jak człowiek i może przegrać na czas.</p>
        <h3>Wygląd strony</h3>
        <div className="motywy" role="radiogroup" aria-label="Wygląd strony">
          {MOTYWY.map(([k, n]) => (
            <button key={k} role="radio" aria-checked={opcje.motyw === k} onClick={() => zmien({ motyw: k })}>
              <i data-motyw={k}><b /></i>{n}
            </button>
          ))}
        </div>
        <h3>Plansza</h3>
        <div className="plansze" role="radiogroup" aria-label="Kolor planszy">
          {([['zielona', 'Zielona'], ['brazowa', 'Brązowa'], ['niebieska', 'Niebieska'], ['fioletowa', 'Fioletowa'], ['szara', 'Szara']] as const).map(([k, n]) => (
            <button key={k} role="radio" aria-checked={opcje.plansza === k} onClick={() => zmien({ plansza: k })}>
              <i style={{ background: `conic-gradient(${PLANSZE[k].ciemne} 25%, ${PLANSZE[k].jasne} 0 50%, ${PLANSZE[k].ciemne} 0 75%, ${PLANSZE[k].jasne} 0)` }} />{n}
            </button>
          ))}
        </div>
        <h3>Skróty klawiszowe</h3>
        <dl className="skroty">{SKROTY.map(([k, co]) => <div key={k}><dt>{k}</dt><dd>{co}</dd></div>)}</dl>
      </div>
    </dialog>
  )
}
