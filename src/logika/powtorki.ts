// Powtórki w odstępach (FSRS). Jedna karta na wariant debiutu, błąd z partii albo zadanie.
import { createEmptyCard, fsrs, Rating, type Card } from 'ts-fsrs'
import { czytajJson } from './postep'
import type { Magazyn } from './zapis'

const KLUCZ = 'trener.powtorki'
const planista = fsrs({ enable_fuzz: false })

export type Karty = Record<string, Card>

export function karty(m: Magazyn): Karty {
  const surowe = czytajJson<Karty>(m, KLUCZ, {})
  for (const k of Object.values(surowe)) {
    k.due = new Date(k.due)
    if (k.last_review) k.last_review = new Date(k.last_review)
  }
  return surowe
}

export function zapiszWynik(m: Magazyn, id: string, udane: boolean, teraz = new Date()): Card {
  const wszystkie = karty(m)
  const { card } = planista.next(wszystkie[id] ?? createEmptyCard(teraz), teraz, udane ? Rating.Good : Rating.Again)
  m.setItem(KLUCZ, JSON.stringify({ ...wszystkie, [id]: card }))
  return card
}

export const doPowtorki = (k: Card | undefined, teraz = new Date()) => !!k && k.due.getTime() <= teraz.getTime()

export function kiedy(k: Card, teraz = new Date()): string {
  const min = Math.round((k.due.getTime() - teraz.getTime()) / 60_000)
  if (min <= 0) return 'teraz'
  if (min < 60) return `za ${min} min`
  if (min < 36 * 60) return `za ${Math.round(min / 60)} godz.`
  return `za ${Math.round(min / 1440)} dni`
}
