/**
 * Attack resolution for the "com cálculo" mode (docs/regras.md, "Ataque" and "Deck de modificadores").
 * The table draws the physical modifier cards and taps them in drawn order; the app does the math.
 */
import type { ActiveCondition } from './conditions.ts'

/** A modifier card as drawn. Abençoado counts as 2x, Amaldiçoado as Nulo. */
export interface ModifierCard {
  value: number | 'double' | 'null'
  rolling?: boolean
}

export type Stance = 'normal' | 'advantage' | 'disadvantage'

/** Fortalecimento gives advantage, Confusão disadvantage; both cancel out. */
export function stanceFrom(attacker: readonly ActiveCondition[]): Stance {
  const strong = attacker.some((c) => c.id === 'strengthen')
  const muddled = attacker.some((c) => c.id === 'muddle')
  if (strong === muddled) return 'normal'
  return strong ? 'advantage' : 'disadvantage'
}

export interface AttackInput {
  /** Attack on the ability card, or the monster's attack stat plus the card's bonus. */
  base: number
  /** Bonuses of the attacker: active cards, items. */
  bonus?: number
  targetPoisoned?: boolean
  stance?: Stance
  /** Cards in drawn order. */
  cards: readonly ModifierCard[]
  shield?: number
  pierce?: number
}

export interface AttackResult {
  /** Undefined while more cards are needed (rolling, or the second card of advantage). */
  damage: number | undefined
  /** Cards still to draw before there is a result. */
  needsCards: boolean
  /** Index of the cards that count (with advantage or disadvantage the other one is discarded). */
  used: number[]
  /** The steps, worded for the screen: "3 base", "+1 veneno", "+1 carta", "×2", "−1 escudo". */
  steps: string[]
}

const isRolling = (card: ModifierCard) => card.rolling === true && typeof card.value === 'number'

/** What a group of cards (rolling ones plus one final) does to an attack value. */
function applyCards(attack: number, group: readonly ModifierCard[]): { value: number; steps: string[] } {
  const rolling = group.filter(isRolling).reduce((sum, c) => sum + (c.value as number), 0)
  const final = group.find((c) => !isRolling(c))
  const steps: string[] = []
  if (rolling !== 0) steps.push(`${signed(rolling)} rolagem`)
  if (!final) return { value: attack + rolling, steps }
  if (final.value === 'null') return { value: 0, steps: [...steps, 'nulo'] }
  // Sums come before the double: the attacker chooses the order, and this is the best for them (docs/regras.md).
  if (final.value === 'double') return { value: (attack + rolling) * 2, steps: [...steps, '×2'] }
  return { value: attack + rolling + final.value, steps: [...steps, `${signed(final.value)} carta`] }
}

const signed = (n: number) => (n >= 0 ? `+${n}` : `−${Math.abs(n)}`)

/** Draws used by one stance, or undefined while more cards are needed. */
function pickCards(attack: number, stance: Stance, cards: readonly ModifierCard[]): number[] | undefined {
  const firstFinal = cards.findIndex((c) => !isRolling(c))
  if (stance === 'normal') return firstFinal < 0 ? undefined : cards.slice(0, firstFinal + 1).map((_, i) => i)
  if (cards.length < 2) return undefined
  const [a, b] = cards as [ModifierCard, ModifierCard]
  if (stance === 'advantage') {
    // A rolling card adds to the other one; two rolling cards keep drawing and everything adds up.
    if (isRolling(a) && isRolling(b)) return firstFinal < 0 ? undefined : cards.slice(0, firstFinal + 1).map((_, i) => i)
    if (isRolling(a) || isRolling(b)) return [0, 1]
    const va = applyCards(attack, [a]).value
    const vb = applyCards(attack, [b]).value
    return [vb > va ? 1 : 0]
  }
  // Disadvantage: rolling cards are ignored; the worse of the two, or the last card without rolling.
  if (!isRolling(a) && !isRolling(b)) {
    const va = applyCards(attack, [a]).value
    const vb = applyCards(attack, [b]).value
    return [vb < va ? 1 : 0]
  }
  if (!isRolling(a)) return [0]
  if (!isRolling(b)) return [1]
  return firstFinal < 0 ? undefined : [firstFinal]
}

/** One attack against one target. */
export function resolveAttack(input: AttackInput): AttackResult {
  const bonus = input.bonus ?? 0
  const poison = input.targetPoisoned ? 1 : 0
  const attack = input.base + bonus + poison
  const steps = [`${input.base} base`]
  if (bonus !== 0) steps.push(`${signed(bonus)} bônus`)
  if (poison) steps.push('+1 veneno')

  const used = pickCards(attack, input.stance ?? 'normal', input.cards)
  if (!used) return { damage: undefined, needsCards: true, used: [], steps }

  const effect = applyCards(attack, used.map((i) => input.cards[i] as ModifierCard))
  steps.push(...effect.steps)
  const shield = Math.max(0, (input.shield ?? 0) - (input.pierce ?? 0))
  if (shield > 0 && effect.value > 0) steps.push(`−${shield} escudo`)
  return { damage: Math.max(0, effect.value - shield), needsCards: false, used, steps }
}

/** The standard deck (docs/regras.md): the buttons the table taps. Rolling cards come from perks and items. */
export const MODIFIER_BUTTONS: readonly { label: string; card: ModifierCard }[] = [
  { label: '+0', card: { value: 0 } },
  { label: '+1', card: { value: 1 } },
  { label: '−1', card: { value: -1 } },
  { label: '+2', card: { value: 2 } },
  { label: '−2', card: { value: -2 } },
  { label: 'Nulo', card: { value: 'null' } },
  { label: '2x', card: { value: 'double' } },
  { label: 'Abençoado', card: { value: 'double' } },
  { label: 'Amaldiçoado', card: { value: 'null' } },
  { label: '+1 rolagem', card: { value: 1, rolling: true } },
  { label: '+2 rolagem', card: { value: 2, rolling: true } },
  { label: '+0 rolagem', card: { value: 0, rolling: true } },
]
