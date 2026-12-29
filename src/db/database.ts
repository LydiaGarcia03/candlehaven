import { Dexie, type EntityTable } from 'dexie'
import type { CombatState } from '../rules/combat.ts'
import type { Settings } from './settings-schema.ts'

export const DB_NAME = 'candlehaven'

/** Settings are a single row, keyed by this ID. */
export const SETTINGS_ID = 'device'

export interface SettingsRow extends Partial<Settings> {
  id: typeof SETTINGS_ID
}

/** A fight (ScenarioRun). `campaignId` is absent for a one-off scenario. */
export interface RunRow {
  id: string
  campaignId?: string
  /**
   * 'active' while being played; 'ended' after victory or defeat, showing the summary; 'archived' once the
   * table starts another fight. Indexed to open straight into combat.
   */
  status: 'active' | 'ended' | 'archived'
  createdAt: number
  updatedAt: number
  state: CombatState
}

/** One step of Desfazer: the state before an action. Only the last UNDO_LIMIT per run are kept. */
export interface RunHistoryRow {
  id?: number
  runId: string
  at: number
  /** What the action did, in pt-BR, for the "Desfeito: …" notice. */
  label: string
  before: CombatState
}

export type CandlehavenDb = Dexie & {
  settings: EntityTable<SettingsRow, 'id'>
  runs: EntityTable<RunRow, 'id'>
  runHistory: EntityTable<RunHistoryRow, 'id'>
}

/**
 * Schema history. Never edit a published version: add a new one with its migration,
 * and never delete user data to migrate.
 */
export function createDb(name: string = DB_NAME): CandlehavenDb {
  const db = new Dexie(name) as CandlehavenDb
  db.version(1).stores({
    settings: 'id',
  })
  // v2: fights and their undo history. New tables only: nothing to migrate.
  db.version(2).stores({
    runs: 'id, status, updatedAt, campaignId',
    runHistory: '++id, runId',
  })
  return db
}

export const db = createDb()
