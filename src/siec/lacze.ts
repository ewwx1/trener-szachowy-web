// Łącze do gry ze znajomym: publiczne serwery MQTT (bez kont), dwa naraz na wypadek awarii jednego.
// Z kodu powstaje nazwa kanału i klucz, więc serwer widzi tylko zaszyfrowane dane.
import mqtt from 'mqtt'
import type { Stan } from '../logika/znajomi'

export const SERWERY = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt']
const CO_ZYJE = 4000

export type Rola = 'a' | 'b'

export interface Lacze {
  /** publikuje mój stan; serwer pamięta ostatni, więc rywal dostanie go też po powrocie */
  wyslij(s: Stan): void
  zamknij(): void
}

export interface Odbior {
  /** stan drugiej strony */
  stan(s: Stan): void
  /** zapamiętany stan mojego miejsca (mógł go zostawić ktoś inny z tym samym kodem) */
  moje?(s: Stan): void
  /** druga strona właśnie się odezwała */
  zyje?(): void
  /** czy mam połączenie z choć jednym serwerem */
  siec?(jest: boolean): void
}

async function klucze(kod: string) {
  const baza = await crypto.subtle.importKey('raw', new TextEncoder().encode(kod), 'PBKDF2', false, ['deriveBits'])
  const bity = new Uint8Array(await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', iterations: 100_000, salt: new TextEncoder().encode('trener-szachowy') }, baza, 384))
  const temat = [...bity.slice(0, 16)].map((b) => b.toString(16).padStart(2, '0')).join('')
  return { temat: `trener-szachowy/v1/${temat}`, klucz: await crypto.subtle.importKey('raw', bity.slice(16), 'AES-GCM', false, ['encrypt', 'decrypt']) }
}

export async function polacz(kod: string, rola: Rola, na: Odbior): Promise<Lacze> {
  const { temat, klucz } = await klucze(kod)
  const rywal = rola === 'a' ? 'b' : 'a'
  let ostatni: string | null = null
  let nr = 0
  // mój ostatni stan, którego żaden serwer jeszcze nie potwierdził
  let niewyslany = false
  let poWyslaniu: (() => void) | null = null

  const zaszyfruj = async (x: unknown) => {
    const iv = crypto.getRandomValues(new Uint8Array(12))
    const dane = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, klucz, new TextEncoder().encode(JSON.stringify(x))))
    // jako napis base64: biblioteka MQTT w przeglądarce nie przyjmuje zwykłych tablic bajtów
    return btoa(String.fromCharCode(...iv, ...dane))
  }
  const odszyfruj = async (tekst: string) => {
    const b = Uint8Array.from(atob(tekst), (c) => c.charCodeAt(0))
    return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, klucz, b.slice(12))))
  }

  const klienci = SERWERY.map((adres) => {
    const k = mqtt.connect(adres, { reconnectPeriod: 2000, connectTimeout: 8000, keepalive: 20 })
    k.on('connect', () => {
      k.subscribe([`${temat}/${rywal}`, `${temat}/${rywal}/zyje`, `${temat}/${rola}`], { qos: 1 })
      if (ostatni) opublikuj(k, ostatni, nr)
      na.siec?.(true)
    })
    k.on('close', () => na.siec?.(klienci.some((x) => x.connected)))
    k.on('error', () => {}) // ponawia sam
    k.on('message', (t, dane, pakiet) => {
      if (t.endsWith('/zyje')) {
        if (pakiet.retain) return
        na.zyje?.()
        // w ukrytej karcie przeglądarka spowalnia zegary do raz na minutę, ale wiadomości dochodzą: odpowiadamy na sygnał rywala
        if (Date.now() - bylem > CO_ZYJE + 1000) zyje()
        return
      }
      odszyfruj(dane.toString()).then((s: Stan) => {
        if (!Array.isArray(s?.ruchy) || !Array.isArray(s.czat)) return
        if (t === `${temat}/${rola}`) na.moje?.(s)
        else na.stan(s)
      }, () => {}) // cudze albo uszkodzone dane
    })
    return k
  })

  function opublikuj(k: (typeof klienci)[number], dane: string, ktory: number) {
    k.publish(`${temat}/${rola}`, dane, { qos: 1, retain: true }, (blad) => {
      if (blad || ktory !== nr) return
      niewyslany = false
      poWyslaniu?.()
    })
  }

  let bylem = 0
  function zyje() {
    bylem = Date.now()
    klienci.forEach((k) => { if (k.connected) k.publish(`${temat}/${rola}/zyje`, '1') })
  }
  const puls = setInterval(zyje, CO_ZYJE)
  klienci.forEach((k) => k.on('connect', zyje))

  return {
    wyslij(s) {
      const moj = ++nr
      niewyslany = true
      void zaszyfruj(s).then((dane) => {
        if (moj !== nr) return // jest już nowszy stan
        ostatni = dane
        klienci.forEach((k) => { if (k.connected) opublikuj(k, dane, moj) })
      })
    },
    zamknij() {
      clearInterval(puls)
      // Ostatnia wiadomość (np. przerwanie albo poddanie) musi dojść, także gdy łącze dopiero się zestawia:
      // rozłączamy się po potwierdzeniu z serwera, a najpóźniej po 15 s.
      let zamkniete = false
      const rozlacz = () => {
        if (zamkniete) return
        zamkniete = true
        clearTimeout(limit)
        setTimeout(() => klienci.forEach((k) => k.end()), 500)
      }
      const limit = setTimeout(rozlacz, 15_000)
      if (niewyslany) poWyslaniu = rozlacz
      else rozlacz()
    },
  }
}
