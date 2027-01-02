import { afterEach, describe, expect, it } from 'vitest'
import { createDb, SETTINGS_ID } from './database.ts'
import { readSettings, saveSettings, setMyCharacter } from './settings.ts'
import { DEFAULT_SETTINGS, parseSettings } from './settings-schema.ts'

let counter = 0
const dbs: ReturnType<typeof createDb>[] = []
function freshDb() {
  const db = createDb(`settings-test-${counter++}`)
  dbs.push(db)
  return db
}

afterEach(async () => {
  await Promise.all(dbs.splice(0).map((db) => db.delete()))
})

describe('parseSettings', () => {
  it('returns the defaults when nothing is stored', () => {
    expect(parseSettings(undefined)).toEqual(DEFAULT_SETTINGS)
  })

  it('keeps valid fields and replaces only the invalid ones', () => {
    expect(parseSettings({ font: 'legible', textSize: 'huge', vibrate: 'yes' })).toEqual({
      ...DEFAULT_SETTINGS,
      font: 'legible',
    })
  })
})

describe('settings in the database', () => {
  it('starts with the defaults: gothic, medium, amber, screen on, no vibration', async () => {
    expect(await readSettings(freshDb())).toEqual({
      font: 'gothic',
      textSize: 'medium',
      candleColor: 'amber',
      keepScreenOn: true,
      vibrate: false,
      myCharacters: [],
    })
  })

  it('saves a change and keeps the other preferences', async () => {
    const db = freshDb()
    await saveSettings({ font: 'classic' }, db)
    await saveSettings({ candleColor: 'blue' }, db)
    expect(await readSettings(db)).toEqual({ ...DEFAULT_SETTINGS, font: 'classic', candleColor: 'blue' })
    expect(await db.settings.get(SETTINGS_ID)).toMatchObject({ id: SETTINGS_ID, font: 'classic' })
  })

  it('remembers whose character it is, each once, without touching the preferences', async () => {
    const db = freshDb()
    await saveSettings({ font: 'classic' }, db)
    await setMyCharacter('a', true, db)
    await setMyCharacter('b', true, db)
    await setMyCharacter('a', true, db)
    expect(await readSettings(db)).toEqual({ ...DEFAULT_SETTINGS, font: 'classic', myCharacters: ['b', 'a'] })
    await setMyCharacter('b', false, db)
    expect((await readSettings(db)).myCharacters).toEqual(['a'])
  })

  it('rejects an invalid value without storing it', async () => {
    const db = freshDb()
    await expect(saveSettings({ textSize: 'huge' as never }, db)).rejects.toThrow()
    expect(await readSettings(db)).toEqual(DEFAULT_SETTINGS)
  })
})
