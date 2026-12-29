/**
 * Backup: every campaign, character, discovery and fight of this device in one JSON file. Device preferences stay out.
 * A file is checked whole before anything is replaced, and what it replaces is kept for an undo.
 */
import { z } from 'zod'
import { db as defaultDb, type CandlehavenDb, type RevealRow, type RunRow } from './database.ts'
import { giveSyncIds } from './reveal-ids.ts'
import { ROW_SCHEMAS } from './row-schemas.ts'

/** 2: discoveries have a syncId. Version 1 files still open, and get theirs when read. */
export const BACKUP_VERSION = 2

const tablesSchema = z.object({
  campaigns: z.array(ROW_SCHEMAS.campaign),
  characters: z.array(ROW_SCHEMAS.character),
  reveals: z.array(ROW_SCHEMAS.reveal),
  scenarioProgress: z.array(ROW_SCHEMAS.progress),
  runs: z.array(ROW_SCHEMAS.run),
})

const backupSchema = tablesSchema
  .extend({ app: z.literal('candlehaven'), schemaVersion: z.union([z.literal(1), z.literal(BACKUP_VERSION)]), exportedAt: z.number() })
  .refine((b) => {
    const ids = new Set(b.campaigns.map((c) => c.id))
    return [...b.characters, ...b.reveals, ...b.scenarioProgress, ...b.runs].every((row) => row.campaignId === undefined || ids.has(row.campaignId as string))
  })

export type Backup = z.infer<typeof backupSchema>
type Tables = Pick<Backup, 'campaigns' | 'characters' | 'reveals' | 'scenarioProgress' | 'runs'>

export interface BackupSummary {
  campaigns: number
  characters: number
  won: number
}

export const summarize = (b: Pick<Tables, 'campaigns' | 'characters' | 'scenarioProgress'>): BackupSummary => ({
  campaigns: b.campaigns.length,
  characters: b.characters.length,
  won: b.scenarioProgress.filter((p) => p.status === 'completed').length,
})

const scope = (db: CandlehavenDb) => [db.campaigns, db.characters, db.reveals, db.scenarioProgress, db.runs, db.runHistory, db.device, db.shares, db.shadows, db.outbox, db.feed]

async function readTables(db: CandlehavenDb): Promise<Tables> {
  const [campaigns, characters, reveals, scenarioProgress, runs] = await Promise.all([
    db.campaigns.toArray(),
    db.characters.toArray(),
    db.reveals.toArray(),
    db.scenarioProgress.toArray(),
    db.runs.toArray(),
  ])
  // Rows and schema describe the same shapes; the file is checked again when it is read.
  return { campaigns, characters, reveals, scenarioProgress, runs } as unknown as Tables
}

export async function createBackup(db: CandlehavenDb = defaultDb): Promise<Backup> {
  return db.transaction('r', scope(db), async () => ({ app: 'candlehaven' as const, schemaVersion: BACKUP_VERSION, exportedAt: Date.now(), ...(await readTables(db)) }))
}

function withSyncIds<T extends Tables>(tables: T): T {
  giveSyncIds(tables.reveals as unknown as RevealRow[], tables.runs as unknown as RunRow[])
  return tables
}

export type ParsedBackup = { ok: true; backup: Backup } | { ok: false; reason: 'notBackup' | 'newer' | 'damaged' }

/** Checks a file's text. Says why it was refused, never what is in it. */
export function parseBackup(text: string): ParsedBackup {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    return { ok: false, reason: 'notBackup' }
  }
  const head = z.object({ app: z.literal('candlehaven'), schemaVersion: z.number() }).safeParse(raw)
  if (!head.success) return { ok: false, reason: 'notBackup' }
  if (head.data.schemaVersion > BACKUP_VERSION) return { ok: false, reason: 'newer' }
  const parsed = backupSchema.safeParse(raw)
  if (!parsed.success) return { ok: false, reason: 'damaged' }
  return { ok: true, backup: { ...withSyncIds(parsed.data), schemaVersion: BACKUP_VERSION } }
}

async function replaceTables(db: CandlehavenDb, tables: Tables, history: readonly unknown[]): Promise<void> {
  await Promise.all([db.campaigns.clear(), db.characters.clear(), db.reveals.clear(), db.scenarioProgress.clear(), db.runs.clear(), db.runHistory.clear()])
  // What comes from a file is not the campaign being shared: it must not overwrite the table's.
  await Promise.all([db.shares.clear(), db.shadows.clear(), db.outbox.clear(), db.feed.clear()])
  await db.campaigns.bulkAdd(tables.campaigns as never)
  await db.characters.bulkAdd(tables.characters as never)
  await db.reveals.bulkAdd(tables.reveals as never)
  await db.scenarioProgress.bulkAdd(tables.scenarioProgress as never)
  await db.runs.bulkAdd(tables.runs as never)
  await db.runHistory.bulkAdd(history as never)
}

/** Replaces everything on this device with the file, keeping what was here for undoImport. All or nothing. */
export async function importBackup(backup: Backup, db: CandlehavenDb = defaultDb): Promise<void> {
  await db.transaction('rw', scope(db), async () => {
    const kept = { tables: await readTables(db), history: await db.runHistory.toArray() }
    await db.device.put({ id: 'beforeImport', at: Date.now(), data: kept })
    await replaceTables(db, backup, [])
  })
}

/** Puts back what the last import replaced. False if there is nothing kept. */
export async function undoImport(db: CandlehavenDb = defaultDb): Promise<boolean> {
  return db.transaction('rw', scope(db), async () => {
    const kept = (await db.device.get('beforeImport'))?.data as { tables: Tables; history: unknown[] } | undefined
    if (!kept) return false
    // What was kept may be from before discoveries had their IDs.
    await replaceTables(db, withSyncIds(kept.tables), kept.history)
    await db.device.delete('beforeImport')
    return true
  })
}

export async function markExported(at: number, db: CandlehavenDb = defaultDb): Promise<void> {
  await db.device.put({ id: 'lastBackup', at })
}

/** When the last backup was exported, and when the last import that can still be undone happened. */
export async function backupStatus(db: CandlehavenDb = defaultDb): Promise<{ exportedAt?: number; importedAt?: number }> {
  const [exported, imported] = await Promise.all([db.device.get('lastBackup'), db.device.get('beforeImport')])
  return { ...(exported ? { exportedAt: exported.at } : {}), ...(imported ? { importedAt: imported.at } : {}) }
}

export async function deviceSummary(db: CandlehavenDb = defaultDb): Promise<BackupSummary> {
  return summarize(await readTables(db))
}
