import type { RevealRow } from '../../db/database.ts'
import type { Gate } from '../../reveal/gate.ts'
import { scenarioSituation, type ScenarioSituation } from '../../rules/scenario-availability.ts'

export interface ScenarioRow {
  id: string
  name: string
  situation: ScenarioSituation
  /** Where it came from, or why it cannot be played. Never what the requirement is. */
  note: string
  /** Revealed by hand (by number): the record can be undone. */
  manual: boolean
}

/** Where a scenario reveal came from, as stored in RevealRow.origin. */
export const ORIGIN_BY_NUMBER = 'number'

function originNote(origin: string): string {
  if (origin === ORIGIN_BY_NUMBER) return 'Liberado pelo número'
  const [kind, id] = origin.split(':')
  if (kind === 'opening') return 'Liberado por uma caixa ou envelope'
  if (kind === 'chest' && id) return `Liberado pelo baú ${id}`
  if (kind === 'scenario' && id) return `Liberado pelo cenário ${id}`
  if (kind === 'event' && id) return `Liberado pelo evento ${id.startsWith('road') ? 'de estrada' : 'de cidade'} ${id.split('-')[1] ?? ''}`
  return 'Liberado'
}

/** The campaign's scenarios on the list, each with its situation and a short note, in book order. */
export function campaignScenarioRows(gate: Gate, completed: readonly string[], reveals: readonly RevealRow[]): ScenarioRow[] {
  const won = new Set(completed)
  const unlockedBy = new Map<string, string>()
  const blocked = new Set<string>()
  for (const id of completed) {
    const rewards = gate.scenarioRewards(id)
    if (rewards.locked) continue
    for (const next of [...rewards.content.unlocks, ...rewards.content.links]) if (!unlockedBy.has(next)) unlockedBy.set(next, id)
    for (const b of rewards.content.blocks) blocked.add(b)
  }
  const achievements = gate.achievementCounts()
  const origins = new Map(reveals.map((r) => [r.contentId, r.origin]))

  return gate.listScenarios().map(({ id, content }) => {
    const situation = scenarioSituation(id, content.requirements, { achievements, completed: won, blocked })
    const origin = origins.get(id)
    const from = unlockedBy.get(id)
    let note: string
    if (situation === 'won') note = 'Vencido'
    else if (situation === 'blocked') note = blocked.has(id) ? 'Bloqueado por outro cenário' : 'Falta cumprir um requisito'
    else if (from !== undefined) note = `Liberado pelo cenário ${from}`
    else if (origin !== undefined) note = originNote(origin)
    else note = 'Cenário inicial'
    return { id, name: content.name, situation, note, manual: origin === ORIGIN_BY_NUMBER && from === undefined }
  })
}
