/** What the goal of a scenario asks for, when defeating enemies is all it asks (docs/regras.md, "Fim do cenário"). */

/** `all`: every enemy of the scenario, the ones behind closed doors too. `revealed`: only the ones in open rooms, and the boss. */
export type KillGoal = 'all' | 'revealed'

/** As the Portuguese scenario book words it: "Matem todos os inimigos", "Matem o Fulano e todos os inimigos revelados". */
const ONLY_KILL = /^matem (?:[oa] [^,]+ e )?todos os inimigos( revelados)?\.?$/i

/** Undefined for any other goal, and for one that asks for something else besides: the table decides those. */
export function killGoal(text: string | undefined): KillGoal | undefined {
  const match = ONLY_KILL.exec(text?.trim() ?? '')
  if (!match) return undefined
  return match[1] === undefined ? 'all' : 'revealed'
}
