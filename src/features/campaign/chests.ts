import type { RevealRow } from '../../db/database.ts'
import type { Gate } from '../../reveal/index.ts'

/** `fight`: opened in the fight under way, where it is handled. */
export type ChestSituation = 'toApply' | 'fight' | 'closed' | 'applied'

export interface ChestRow {
  id: string
  scenarioId: string
  situation: ChestSituation
  /** Who got it, once applied; undefined when nobody on the list did. */
  characterId?: string | undefined
}

/** The numbered chests of the scenarios on the list, in book order. Closed ones are only a number. */
export function campaignChestRows(gate: Gate, reveals: readonly RevealRow[], openedInFight: readonly string[]): ChestRow[] {
  const opened = new Map(reveals.map((r) => [r.contentId, r]))
  return gate.listScenarios().flatMap(({ id: scenarioId, content }) =>
    content.chests.map((n): ChestRow => {
      const id = String(n)
      const row = opened.get(id)
      if (row?.applied) return { id, scenarioId, situation: 'applied', characterId: row.applied.characterId }
      if (row) return { id, scenarioId, situation: 'toApply' }
      return { id, scenarioId, situation: openedInFight.includes(id) ? 'fight' : 'closed' }
    }),
  )
}
