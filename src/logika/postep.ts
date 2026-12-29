// Postępy w nauce: dni z aktywnością i kopia zapasowa całego zapisu.
import type { Magazyn } from './zapis'

export const PREFIKS = 'trener.'
const DNI = 'trener.dni'
export const KLUCZE = ['trener.partie', 'trener.bledy', 'trener.powtorki', 'trener.zadania', 'trener.opcje', 'trener.ustawienia', 'trener.kursy', 'trener.nauka', DNI] as const

export function czytajJson<T>(m: Magazyn, klucz: string, domyslne: T): T {
  try {
    const x = JSON.parse(m.getItem(klucz) ?? 'null')
    return x ?? domyslne
  } catch {
    return domyslne
  }
}

export const dzien = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export function zaliczDzien(m: Magazyn, teraz = new Date()) {
  const dni = czytajJson<string[]>(m, DNI, [])
  if (!dni.includes(dzien(teraz))) m.setItem(DNI, JSON.stringify([...dni, dzien(teraz)].slice(-400)))
}

/** Liczba kolejnych dni z nauką, kończąca się dziś albo wczoraj. */
export function seria(m: Magazyn, teraz = new Date()): number {
  const dni = new Set(czytajJson<string[]>(m, DNI, []))
  const d = new Date(teraz)
  if (!dni.has(dzien(d))) d.setDate(d.getDate() - 1)
  let n = 0
  while (dni.has(dzien(d))) { n++; d.setDate(d.getDate() - 1) }
  return n
}

export function kopia(m: Magazyn): string {
  return JSON.stringify({ trener: 1, dane: Object.fromEntries(KLUCZE.map((k) => [k, m.getItem(k)]).filter(([, v]) => v !== null)) })
}

export function przywroc(m: Magazyn, tekst: string) {
  const x = JSON.parse(tekst)
  if (x?.trener !== 1 || typeof x.dane !== 'object') throw new Error('To nie jest kopia postępów z tej aplikacji.')
  for (const k of KLUCZE) if (typeof x.dane[k] === 'string') m.setItem(k, x.dane[k])
}
