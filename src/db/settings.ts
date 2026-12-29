import { db as defaultDb, SETTINGS_ID, type CandlehavenDb } from './database.ts'
import { parseSettings, settingsSchema, type Settings } from './settings-schema.ts'

export async function readSettings(db: CandlehavenDb = defaultDb): Promise<Settings> {
  return parseSettings(await db.settings.get(SETTINGS_ID))
}

/** Saves one or more preferences at once. Invalid values are rejected, not stored. */
export async function saveSettings(patch: Partial<Settings>, db: CandlehavenDb = defaultDb): Promise<void> {
  const valid = settingsSchema.partial().parse(patch)
  await db.transaction('rw', db.settings, async () => {
    const current = parseSettings(await db.settings.get(SETTINGS_ID))
    await db.settings.put({ ...current, ...valid, id: SETTINGS_ID })
  })
}
