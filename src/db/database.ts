import { Dexie, type EntityTable } from 'dexie'
import type { Settings } from './settings-schema.ts'

export const DB_NAME = 'candlehaven'

/** Settings are a single row, keyed by this ID. */
export const SETTINGS_ID = 'device'

export interface SettingsRow extends Partial<Settings> {
  id: typeof SETTINGS_ID
}

export type CandlehavenDb = Dexie & {
  settings: EntityTable<SettingsRow, 'id'>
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
  return db
}

export const db = createDb()
