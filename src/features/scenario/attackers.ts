import { currentTurn, heroes, isDefeated, justArrived, roundOrder, type CombatState, type Figure } from '../../rules/combat.ts'

/**
 * Who may be attacking this figure, most likely first. In the turn of the other side, whoever acts in it: the hero and
 * the summons, or the monsters of that type. Out of it, everyone on the other side. Never one summoned in this round.
 */
export function attackersOf(state: CombatState, target: Figure): Figure[] {
  const turn = currentTurn(state)
  if (target.kind === 'monster') {
    if (turn?.kind === 'hero') return [turn.hero, ...turn.summons.filter((s) => !justArrived(state, s))]
    return heroes(state).filter((h) => !h.exhausted)
  }
  const types = turn?.kind === 'monster' ? [turn] : roundOrder(state)
  return types.flatMap((t) => (t.kind === 'monster' ? t.standees.filter((m) => !isDefeated(m) && !justArrived(state, m)) : []))
}
