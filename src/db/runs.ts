/**
 * The only functions that write fights. Every tap saves at once, keeping the state before it for Desfazer
 * (the last UNDO_LIMIT actions per run).
 */
import { reopenScenario, type CombatState } from '../rules/combat.ts'
import { applyReversal, joinReversals, reversal } from '../sync/undo.ts'
import { countersOf, decode, encode } from '../sync/wire.ts'
import { db as defaultDb, type CandlehavenDb, type RunHistoryRow, type RunRow } from './database.ts'
import { newId } from './reveal-ids.ts'

export const UNDO_LIMIT = 50
/** Taps on the same thing closer than this are one step for Desfazer. */
export const GROUP_MS = 1500

/** What the action did. A function when quick taps may join: it gets the state before the first and after the last. */
export type ActionLabel = string | ((before: CombatState, after: CombatState) => string)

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

const encodeRun = (run: RunRow) => encode('run', run) ?? {}

/** Whether other phones are changing this fight too. */
async function isShared(db: CandlehavenDb, run: RunRow): Promise<boolean> {
  const share = run.campaignId === undefined ? undefined : await db.shares.get(run.campaignId)
  return share !== undefined && !share.ended
}

const statusOf = (state: CombatState) => (state.phase === 'ended' ? 'ended' : 'active')

/**
 * Applies one action: `change` gets the stored state and returns the next one. An action that changes
 * nothing (returns the same object) is not stored and leaves no undo step. Quick actions in a row with the same
 * `group` are one step; if together they changed nothing, none.
 */
export async function act(
  runId: string,
  label: ActionLabel,
  change: (state: CombatState) => CombatState,
  db: CandlehavenDb = defaultDb,
  group?: string,
): Promise<void> {
  await db.transaction('rw', db.runs, db.runHistory, async () => {
    const run = await db.runs.get(runId)
    if (!run) throw new Error(`Combate ${runId} não encontrado`)
    const next = change(run.state)
    if (next === run.state) return
    const now = Date.now()
    const last = group === undefined ? undefined : await db.runHistory.where('runId').equals(runId).last()
    const joins = last !== undefined && last.group === group && now - last.at < GROUP_MS
    const before = joins ? last.before : run.state
    const step: RunHistoryRow = { runId, at: now, label: typeof label === 'string' ? label : label(before, next), before }
    if (group !== undefined) step.group = group
    if (run.campaignId !== undefined) {
      const back = reversal(encodeRun(run), encodeRun({ ...run, state: next }), countersOf('run'))
      step.back = joins && last.back ? joinReversals(last.back, back) : back
    }
    if (joins && last.id !== undefined) await db.runHistory.delete(last.id)
    // −1 and +1 right after: nothing left to take back.
    if (!joins || (step.back ? step.back.length > 0 : JSON.stringify(before) !== JSON.stringify(next))) await db.runHistory.add(step)
    const ended = run.campaignId !== undefined && next.phase === 'ended' && run.state.phase !== 'ended'
    await db.runs.put({ ...run, state: next, status: statusOf(next), ...(ended ? { endings: (run.endings ?? 0) + 1 } : {}), updatedAt: now })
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

export interface UndoResult {
  label: string
  /** False: the table moved on since, and taking it back would throw away what the others did. */
  done: boolean
}

/**
 * Desfazer. Alone, goes back to the state before the last action. In a shared fight, takes back only what the last
 * action made on this phone changed, and that goes to the others as one more change. Undefined if there is nothing.
 */
export async function undoStep(runId: string, db: CandlehavenDb = defaultDb): Promise<UndoResult | undefined> {
  return db.transaction('rw', db.runs, db.runHistory, db.shares, async () => {
    const run = await db.runs.get(runId)
    const last = await db.runHistory.where('runId').equals(runId).last()
    // Once in the campaign, the ending is taken back first (undoEnding).
    if (!run || run.applied || !last?.id) return undefined
    const now = Date.now()
    if (!(await isShared(db, run))) {
      await db.runs.put({ ...run, state: last.before, status: statusOf(last.before), updatedAt: now })
      await db.runHistory.delete(last.id)
      return { label: last.label, done: true }
    }
    if (!last.back) return undefined
    // Taken back or not, the step is over: the next tap goes on to the one before.
    await db.runHistory.delete(last.id)
    const data = applyReversal(encodeRun(run), last.back)
    if (!data) return { label: last.label, done: false }
    const { state } = decode('run', data, run.campaignId ?? '', run, now)
    await db.runs.put({ ...run, state, status: statusOf(state), updatedAt: now })
    return { label: last.label, done: true }
  })
}

/** What was undone, or undefined if nothing was. */
export async function undo(runId: string, db: CandlehavenDb = defaultDb): Promise<string | undefined> {
  const result = await undoStep(runId, db)
  return result?.done ? result.label : undefined
}

/** "Voltar ao combate", from the ending. In a shared fight someone else may have ended it. */
export async function reopenRun(runId: string, db: CandlehavenDb = defaultDb): Promise<void> {
  await db.transaction('rw', db.runs, db.runHistory, db.shares, async () => {
    const run = await db.runs.get(runId)
    if (!run || run.applied || run.state.phase !== 'ended') return
    if (!(await isShared(db, run))) {
      await undo(runId, db)
      return
    }
    const last = await db.runHistory.where('runId').equals(runId).last()
    if (last?.id && last.back?.some(({ op }) => op.path[1] === 'outcome')) await db.runHistory.delete(last.id)
    await db.runs.put({ ...run, state: reopenScenario(run.state), status: 'active', updatedAt: Date.now() })
  })
}

/** How many steps Desfazer still has. */
export async function undoCount(runId: string, db: CandlehavenDb = defaultDb): Promise<number> {
  const steps = db.runHistory.where('runId').equals(runId)
  const run = await db.runs.get(runId)
  return run && (await isShared(db, run)) ? steps.filter((s) => s.back !== undefined).count() : steps.count()
}

/** Removes a fight and its history. The screen confirms first: this cannot be undone. */
export async function deleteRun(runId: string, db: CandlehavenDb = defaultDb): Promise<void> {
  await db.transaction('rw', db.runs, db.runHistory, async () => {
    await db.runHistory.where('runId').equals(runId).delete()
    await db.runs.delete(runId)
  })
}
