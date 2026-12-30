/**
 * A character's attack modifier deck (docs/regras.md, "Deck de modificadores padrão"): the 20 cards of the base deck,
 * changed by the marked perks. Always worked out from the perks, never stored. Pure.
 */

export interface DeckCard {
  count: number
  attackModifier: { type: string; rolling?: boolean; effects?: readonly { type: string; value?: unknown }[] }
}

export interface DeckPerk {
  type: string
  cards?: readonly DeckCard[]
}

/** The base decks are numbered 1 to 4, one per player (rulebook, page 11). */
export const PLAYER_NUMBERS = [1, 2, 3, 4] as const

/** The standard deck, in the order the sheet lists it. */
export const BASE_DECK: readonly { type: string; count: number }[] = [
  { type: 'plus0', count: 6 },
  { type: 'plus1', count: 5 },
  { type: 'minus1', count: 5 },
  { type: 'plus2', count: 1 },
  { type: 'minus2', count: 1 },
  { type: 'null', count: 1 },
  { type: 'double', count: 1 },
]
export const BASE_DECK_SIZE = BASE_DECK.reduce((sum, c) => sum + c.count, 0)

/** What `times` boxes of a perk take out of the deck and put into it. A replacement takes its first card out. */
export function perkCards(perk: DeckPerk, times = 1): { out: DeckCard[]; into: DeckCard[] } {
  const cards = (perk.cards ?? []).map((c) => ({ ...c, count: c.count * times }))
  if (perk.type === 'remove') return { out: cards, into: [] }
  if (perk.type === 'replace') return { out: cards.slice(0, 1), into: cards.slice(1) }
  return { out: [], into: cards }
}

export interface ModifierDeck {
  base: { type: string; count: number; full: number }[]
  /** Base cards still in the deck. */
  baseCount: number
  /** Cards of the class, equal ones together. */
  added: DeckCard[]
  addedCount: number
  total: number
}

const isPlain = ({ attackModifier: m }: DeckCard) => !m.rolling && (m.effects ?? []).length === 0
const keyOf = ({ attackModifier: m }: DeckCard) => JSON.stringify([m.type, m.rolling === true, (m.effects ?? []).map((e) => [e.type, e.value])])
const countAll = (cards: readonly { count: number }[]) => cards.reduce((sum, c) => sum + c.count, 0)

/** The deck with these perks marked. `marks` may have holes: perks never marked. */
export function modifierDeck(perks: readonly DeckPerk[], marks: readonly number[]): ModifierDeck {
  const changes = perks.map((perk, i) => perkCards(perk, Math.max(0, marks[i] ?? 0)))
  const added = new Map<string, DeckCard>()
  for (const card of changes.flatMap((c) => c.into)) {
    if (card.count > 0) added.set(keyOf(card), { ...card, count: card.count + (added.get(keyOf(card))?.count ?? 0) })
  }
  const base = BASE_DECK.map((c) => ({ ...c, full: c.count }))
  // After every addition: a perk may take out a card another perk put in, whatever the order they were marked.
  for (const card of changes.flatMap((c) => c.out)) {
    let left = card.count
    const inBase = isPlain(card) ? base.find((b) => b.type === card.attackModifier.type) : undefined
    if (inBase) {
      const taken = Math.min(left, inBase.count)
      inBase.count -= taken
      left -= taken
    }
    const own = added.get(keyOf(card))
    if (own && left > 0) {
      if (own.count > left) added.set(keyOf(card), { ...own, count: own.count - left })
      else added.delete(keyOf(card))
    }
  }
  const cards = [...added.values()]
  const baseCount = countAll(base)
  const addedCount = countAll(cards)
  return { base, baseCount, added: cards, addedCount, total: baseCount + addedCount }
}
