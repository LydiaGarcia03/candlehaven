/**
 * Whether a scenario on the list can be played (pure: the screen passes what the campaign has earned).
 * Requirements are alternatives: one is enough. Each lists party and global achievements; a "!" in front means
 * the achievement must NOT have been earned.
 */

export interface ScenarioRequirement {
  party?: readonly string[]
  global?: readonly string[]
}

export interface Earned {
  /** Earned achievements, as `party:${id}` or `global:${id}`. */
  achievements: ReadonlySet<string>
  /** Scenarios won. */
  completed: ReadonlySet<string>
  /** Scenarios blocked by a victory elsewhere. */
  blocked: ReadonlySet<string>
}

export type ScenarioSituation = 'open' | 'won' | 'blocked'

function alternativeMet(requirement: ScenarioRequirement, achievements: ReadonlySet<string>): boolean {
  const check = (kind: 'party' | 'global') => (id: string) =>
    id.startsWith('!') ? !achievements.has(`${kind}:${id.slice(1)}`) : achievements.has(`${kind}:${id}`)
  return (requirement.party ?? []).every(check('party')) && (requirement.global ?? []).every(check('global'))
}

export function requirementsMet(requirements: readonly ScenarioRequirement[], achievements: ReadonlySet<string>): boolean {
  return requirements.length === 0 || requirements.some((r) => alternativeMet(r, achievements))
}

/** Won stays won; otherwise blocked by another victory or by unmet requirements; else open to play. */
export function scenarioSituation(id: string, requirements: readonly ScenarioRequirement[], earned: Earned): ScenarioSituation {
  if (earned.completed.has(id)) return 'won'
  if (earned.blocked.has(id) || !requirementsMet(requirements, earned.achievements)) return 'blocked'
  return 'open'
}
