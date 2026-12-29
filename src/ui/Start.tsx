// Strona startowa: karty z planszami, po jednej na dział. Otwiera ją nazwa aplikacji.
import { seria } from '../logika/postep'
import { odtworz } from '../logika/szachy'
import { wynikPartii } from '../logika/partia'
import { wczytajZadania } from '../logika/zadania'
import { doCwiczen, wczytajPartie } from '../logika/zapis'
import { zalegle } from './Boczny'
import { Tablica, type Cel } from './Menu'

const poRuchach = (ruchy: string) => odtworz({ ruchy: ruchy.split(' ') }).fen()
/** obrazki na kartach, gdy nie ma jeszcze własnych pozycji */
const WLOSKA = poRuchach('e2e4 e7e5 g1f3 b8c6 f1c4 f8c5')
const TAKTYKA = poRuchach('e2e4 e7e5 f1c4 b8c6 d1h5 g8f6')
const SYCYLIJSKA = poRuchach('e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 a7a6')
const GAMBIT = poRuchach('d2d4 d7d5 c2c4 e7e6 b1c3 g8f6 c4d5 e6d5 c1g5 c7c6')

const KONCOWKA = '8/r4pk1/8/8/4N3/6P1/5PKP/8 w - - 0 1'

interface Props { idz: (c: Cel | 'menu') => void; tablica: () => void; gotowe: boolean }

export function Start({ idz, tablica, gotowe }: Props) {
  const partie = wczytajPartie(localStorage)
  const przerwana = partie.find((p) => !wynikPartii(p))
  const ostatnia = partie.find((p) => p.ruchy.length)
  const blad = doCwiczen(localStorage)[0]
  const ile = zalegle()
  const zadania = wczytajZadania(localStorage)
  const dni = seria(localStorage)
  const koncowa = (p: typeof ostatnia, zamiast: string) => (p ? odtworz({ ruchy: p.ruchy.map((r) => r.uci) }).fen() : zamiast)

  return (
    <main className="strona-startowa">
      <header>
        <h1>Start</h1>
        <dl>
          <div><dt>Ranking zadań</dt><dd>{zadania.rozwiazane ? Math.round(zadania.rating) : '–'}</dd></div>
          <div><dt>Do powtórki</dt><dd>{ile.bledy + ile.debiuty}</dd></div>
          <div><dt>Dni z rzędu</dt><dd>{dni}</dd></div>
        </dl>
      </header>
      <div className="karty">
        <Karta glowna nazwa="Zagraj z botem" opis={przerwana ? 'Masz przerwaną partię' : 'Wybierz tempo, kolor i siłę'} przycisk={przerwana ? 'Wróć do partii' : 'Graj'}
          fen={koncowa(przerwana, odtworz({ ruchy: [] }).fen())} kolor={przerwana?.kolorGracza} idz={() => idz('menu')} />
        <Karta nazwa="Nauka" opis="Plan na 30 minut i Twój postęp" przycisk="Zacznij dzień" fen={WLOSKA} idz={() => idz('nauka')} />
        <Karta nazwa="Końcówki" opis="Wygrana, remis, złożone" przycisk="Trenuj" fen={KONCOWKA} idz={() => idz('koncowki')} />
        <Karta nazwa="Na ślepo" opis="Szachy bez widocznych figur" przycisk="Spróbuj" fen="4k3/8/8/8/8/8/8/4K3 w - - 0 1" idz={() => idz('naslepo')} />
        <Karta nazwa="Zadania" opis="Taktyka na Twoim poziomie" przycisk="Rozwiązuj" fen={TAKTYKA} idz={() => idz('zadania')} />
        <Karta nazwa="Debiuty" opis={ile.debiuty ? `Do powtórki: ${ile.debiuty}` : 'Kursy z objaśnieniami'} przycisk="Ucz się" fen={WLOSKA} idz={() => idz('debiuty')} />
        <Karta nazwa="Moje błędy" opis={ile.bledy ? `Do poprawienia: ${ile.bledy}` : blad ? 'Mini puzzle z Twoich partii' : 'Pojawią się po partiach'} przycisk="Popraw"
          fen={blad?.fen ?? GAMBIT} kolor={blad?.fen.split(' ')[1] as 'w' | 'b' | undefined} idz={() => idz('bledy')} />
        <Karta nazwa="Analiza" opis="Swobodna tablica z silnikiem" przycisk="Analizuj" fen={koncowa(ostatnia, SYCYLIJSKA)} kolor={ostatnia?.kolorGracza} idz={tablica} wylaczona={!gotowe} />
      </div>
    </main>
  )
}

function Karta({ nazwa, opis, przycisk, fen, kolor = 'w', idz, glowna, wylaczona }: {
  nazwa: string; opis: string; przycisk: string; fen: string; kolor?: 'w' | 'b'; idz: () => void; glowna?: boolean; wylaczona?: boolean
}) {
  return (
    <button className={`karta-startu${glowna ? ' wiodaca' : ''}`} onClick={idz} disabled={wylaczona}>
      <Tablica fen={fen} kolor={kolor} />
      <span className="opis"><b>{nazwa}</b><small>{opis}</small><span className="akcja">{przycisk}</span></span>
    </button>
  )
}
