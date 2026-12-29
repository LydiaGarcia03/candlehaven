/** IDs of discoveries that mean the same on every device, unlike the row number of each database. */
import type { RevealRow, RunRow } from './database.ts'

export function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
}

/**
 * A chest or a scenario is discovered once, so two devices recording it at the same time make the same record.
 * Items are different: each looted card is one more copy.
 */
export const revealSyncId = (kind: string, contentId: string) => (kind === 'item' ? newId() : `${kind}-${encodeURIComponent(contentId)}`)

type NewReveal = Pick<RevealRow, 'campaignId' | 'kind' | 'contentId' | 'at' | 'origin'>
export const newReveal = (row: NewReveal): RevealRow => ({ ...row, syncId: revealSyncId(row.kind, row.contentId) })

type OldAdded = { rowId?: number; syncId?: string }

/**
 * Gives an ID to the discoveries recorded before there was one, and turns the row numbers kept by applied chests and
 * endings into those IDs. Changes the rows in place; doing it again changes nothing.
 */
export function giveSyncIds(reveals: RevealRow[], runs: RunRow[]): void {
  const taken = new Set(reveals.flatMap((r) => (r.syncId ? [`${r.campaignId} ${r.syncId}`] : [])))
  for (const r of reveals) {
    if (r.syncId) continue
    const wanted = revealSyncId(r.kind, r.contentId)
    r.syncId = taken.has(`${r.campaignId} ${wanted}`) ? newId() : wanted
    taken.add(`${r.campaignId} ${r.syncId}`)
  }
  const byRow = new Map(reveals.map((r) => [r.id, r.syncId]))
  for (const r of reveals) {
    for (const added of (r.applied?.added ?? []) as OldAdded[]) {
      if (added.rowId === undefined) continue
      const syncId = byRow.get(added.rowId)
      if (syncId) added.syncId = syncId
      delete added.rowId
    }
  }
  for (const run of runs) {
    if (!run.applied) continue
    run.applied.revealsAdded = (run.applied.revealsAdded as (string | number)[]).flatMap((id) => (typeof id === 'string' ? [id] : (byRow.get(id) ?? [])))
  }
}
