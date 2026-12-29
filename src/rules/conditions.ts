import type { ConditionId } from '../content/glossary.ts'

/**
 * Conditions on a figure (docs/regras.md, "Condições").
 * Immobilize, disarm, stun, muddle, invisible and strengthen end at the end of the figure's next turn.
 * They do not stack; applying again renews the duration. The others stay until removed (a heal, a card).
 */
export const EXPIRING_CONDITIONS: readonly ConditionId[] = ['immobilize', 'disarm', 'stun', 'muddle', 'invisible', 'strengthen']
export const NEGATIVE_CONDITIONS: readonly ConditionId[] = ['poison', 'wound', 'immobilize', 'disarm', 'stun', 'muddle', 'curse']

export interface ActiveCondition {
  id: ConditionId
  /**
   * For expiring conditions: how many ends of this figure's turn it still lasts.
   * Applied during the figure's own turn, "next turn" is the one in the next round: 2. Otherwise 1.
   */
  turnEndsLeft?: number
}

export function isExpiring(id: ConditionId): boolean {
  return EXPIRING_CONDITIONS.includes(id)
}

export function isNegative(id: ConditionId): boolean {
  return NEGATIVE_CONDITIONS.includes(id)
}

/** Adds a condition, or renews it if the figure already has it. */
export function applyCondition(
  conditions: readonly ActiveCondition[],
  id: ConditionId,
  duringOwnTurn: boolean,
): ActiveCondition[] {
  const condition: ActiveCondition = isExpiring(id) ? { id, turnEndsLeft: duringOwnTurn ? 2 : 1 } : { id }
  return [...conditions.filter((c) => c.id !== id), condition]
}

export function removeCondition(conditions: readonly ActiveCondition[], id: ConditionId): ActiveCondition[] {
  return conditions.filter((c) => c.id !== id)
}

/** End of this figure's turn: expiring conditions count down and leave at zero. */
export function endTurn(conditions: readonly ActiveCondition[]): ActiveCondition[] {
  return conditions.flatMap((c) => {
    if (c.turnEndsLeft === undefined) return [c]
    const left = c.turnEndsLeft - 1
    return left > 0 ? [{ ...c, turnEndsLeft: left }] : []
  })
}

/**
 * A heal (docs/regras.md): poison takes the heal and is removed, healing nothing; otherwise it heals.
 * Wound is removed by any heal. Returns the health after the heal (never above max) and the conditions left.
 */
export function heal(
  health: number,
  maxHealth: number,
  amount: number,
  conditions: readonly ActiveCondition[],
): { health: number; conditions: ActiveCondition[] } {
  const poisoned = conditions.some((c) => c.id === 'poison')
  const remaining = conditions.filter((c) => c.id !== 'poison' && c.id !== 'wound')
  return { health: poisoned ? health : Math.min(maxHealth, health + amount), conditions: remaining }
}
