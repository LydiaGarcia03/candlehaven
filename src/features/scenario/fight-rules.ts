import { CONDITION_LABELS, type ConditionId } from '../../content/glossary.ts'
import type { Gate } from '../../reveal/index.ts'
import { heroes, isDefeated, type CombatState, type Figure } from '../../rules/combat.ts'
import { levelEffects } from '../../rules/scenario-level.ts'
import { monsterLabel } from './content.ts'

/** What a rule means in the fight going on. */
export interface FightRule {
  ruleId: string
  /** The line in the list, and the end of "Agora: …" in the open rule. */
  line: string
}

const joined = new Intl.ListFormat('pt-BR', { type: 'conjunction' })

/** Shorter than figureName, to fit several in a line: "Guarda Bandido 2". */
const shortName = (gate: Gate, f: Figure) => (f.kind === 'monster' ? `${monsterLabel(gate, f.monsterId)} ${f.standee}` : f.name)

/**
 * "Agora neste combate": the conditions in play and on whom, the trap damage at this level and who takes a long rest.
 * `following`: whoever only follows does not see the choice of a long rest before the round starts.
 */
export function fightRules(state: CombatState, gate: Gate, following = false): FightRule[] {
  if (state.phase === 'ended') return []
  const inPlay = state.figures.filter((f) => (f.kind === 'hero' ? !f.exhausted : !isDefeated(f)))
  const conditions = (Object.keys(CONDITION_LABELS) as ConditionId[]).flatMap((id) => {
    const names = inPlay.filter((f) => f.conditions.some((c) => c.id === id)).map((f) => shortName(gate, f))
    return names.length > 0 ? [{ ruleId: id, line: joined.format(names) }] : []
  })
  const resting = following && state.phase === 'initiative' ? [] : heroes(state).filter((h) => h.longRest && !h.exhausted)
  return [
    ...conditions,
    { ruleId: 'traps', line: `${levelEffects(state.level, state.solo).trapDamage} de dano neste cenário` },
    ...(resting.length > 0 ? [{ ruleId: 'long-rest', line: `${joined.format(resting.map((h) => h.name))}, nesta rodada` }] : []),
  ]
}

/** "Agora: …" of any rule, also of those too minor for the list. */
export function fightNote(ruleId: string, state: CombatState, gate: Gate, following = false): string | undefined {
  const listed = fightRules(state, gate, following).find((r) => r.ruleId === ruleId)
  if (listed) return listed.line
  const effects = levelEffects(state.level, state.solo)
  switch (ruleId) {
    case 'scenario-level':
      return `este cenário está no nível ${effects.level}${state.solo ? `; sozinho, a armadilha causa ${effects.trapDamage} de dano` : ''}`
    case 'hazardous-terrain':
      return `${effects.hazardDamage} de dano por hexágono neste cenário`
    case 'coins':
      return `cada moeda vale ${effects.goldPerCoin} de ouro neste cenário`
    default:
      return undefined
  }
}
