/**
 * The only functions that write fights. Every tap saves at once, keeping the state before it for Desfazer
 * (the last UNDO_LIMIT actions per run).
 */
import type { CombatState } from '../rules/combat.ts'
import { db as defaultDb, type CandlehavenDb, type RunRow } from './database.ts'

export const UNDO_LIMIT = 50

function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`
}

/** Stores a new fight, already set up (rules/combat.ts createCombat, with the first rooms open). */
export async function startRun(state: CombatState, campaignId?: string, db: CandlehavenDb = defaultDb): Promise<string> {
  const id = newId()
  const now = Date.now()
  const row: RunRow = { id, status: 'active', createdAt: now, updatedAt: now, state }
  if (campaignId !== undefined) row.campaignId = campaignId
  await db.transaction('rw', db.runs, async () => {
    // A summary with nothing left to do gives way to the new fight; one still to apply waits for its turn.
    const done = (await db.runs.where('status').equals('ended').toArray()).filter((r) => r.campaignId === undefined || r.applied)
    for (const r of done) await db.runs.update(r.id, { status: 'archived' })
    await db.runs.add(row)
  })
  return id
}

/** The fight being played, if any: the most recently changed active one. */
export async function activeRun(db: CandlehavenDb = defaultDb): Promise<RunRow | undefined> {
  const active = await db.runs.where('status').equals('active').toArray()
  return active.sort((a, b) => b.updatedAt - a.updatedAt)[0]
}

/**
 * Applies one action: `change` gets the stored state and returns the next one. An action that changes
 * nothing (returns the same object) is not stored and leaves no undo step.
 */
export async function act(
  runId: string,
  label: string,
  change: (state: CombatState) => CombatState,
  db: CandlehavenDb = defaultDb,
): Promise<void> {
  await db.transaction('rw', db.runs, db.runHistory, async () => {
    const run = await db.runs.get(runId)
    if (!run) throw new Error(`Combate ${runId} não encontrado`)
    const next = change(run.state)
    if (next === run.state) return
    const now = Date.now()
    await db.runHistory.add({ runId, at: now, label, before: run.state })
    await db.runs.put({ ...run, state: next, status: next.phase === 'ended' ? 'ended' : 'active', updatedAt: now })
    const ids = (await db.runHistory.where('runId').equals(runId).primaryKeys()).filter((k): k is number => k !== undefined)
    if (ids.length > UNDO_LIMIT) await db.runHistory.bulkDelete(ids.sort((a, b) => a - b).slice(0, ids.length - UNDO_LIMIT))
  })
}

/** The fight to show on the combat tab: the one under way, or the last one ended (its summary). */
export async function currentRun(db: CandlehavenDb = defaultDb): Promise<RunRow | undefined> {
  const shown = await db.runs.where('status').anyOf('active', 'ended').toArray()
  return shown.sort((a, b) => b.updatedAt - a.updatedAt)[0]
}

/** After the summary: the fight leaves the combat tab, kept in the database. */
export async function archiveRun(runId: string, db: CandlehavenDb = defaultDb): Promise<void> {
  await db.runs.update(runId, { status: 'archived' })
}

/** Desfazer: goes back to the state before the last action. Returns what was undone, or undefined if nothing. */
export async function undo(runId: string, db: CandlehavenDb = defaultDb): Promise<string | undefined> {
  return db.transaction('rw', db.runs, db.runHistory, async () => {
    const run = await db.runs.get(runId)
    const last = await db.runHistory.where('runId').equals(runId).last()
    // Once in the campaign, the ending is taken back first (undoEnding).
    if (!run || run.applied || !last?.id) return undefined
    await db.runs.put({ ...run, state: last.before, status: last.before.phase === 'ended' ? 'ended' : 'active', updatedAt: Date.now() })
    await db.runHistory.delete(last.id)
    return last.label
  })
}

export async function undoCount(runId: string, db: CandlehavenDb = defaultDb): Promise<number> {
  return db.runHistory.where('runId').equals(runId).count()
}

/** Removes a fight and its history. The screen confirms first: this cannot be undone. */
export async function deleteRun(runId: string, db: CandlehavenDb = defaultDb): Promise<void> {
  await db.transaction('rw', db.runs, db.runHistory, async () => {
    await db.runHistory.where('runId').equals(runId).delete()
    await db.runs.delete(runId)
  })
}
