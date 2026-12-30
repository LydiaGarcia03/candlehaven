/** What an event left for the next scenario, put on the heroes when the fight starts. Pure. */
import type { ConditionId } from '../content/glossary.ts'
import { changeHp, heroes, setCondition, type CombatState } from './combat.ts'
import type { NextEffects } from './events.ts'

/** Bênção and Maldição are cards for the deck: the table shuffles them in. */
const CARD_CONDITIONS = ['bless', 'curse']

export const isCardCondition = (id: string) => CARD_CONDITIONS.includes(id)

/** Whether the app can put any of it on the heroes. The rest is up to the table. */
export const appliesToHeroes = (next: NextEffects) => next.damage > 0 || next.conditions.some((id) => !isCardCondition(id))

/** Damage and conditions for the heroes who were in the party at the event. Nobody starts at 0. */
export function startWith(state: CombatState, party: readonly string[], next: NextEffects): CombatState {
  let result = state
  for (const hero of heroes(state)) {
    if (hero.characterId === undefined || !party.includes(hero.characterId)) continue
    result = changeHp(result, hero.key, -Math.min(next.damage, hero.hp - 1))
    for (const id of next.conditions) if (!isCardCondition(id)) result = setCondition(result, hero.key, id as ConditionId, true)
  }
  return result
}
