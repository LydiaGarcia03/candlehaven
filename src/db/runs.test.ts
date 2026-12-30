import { afterEach, describe, expect, it } from 'vitest'
import { changeHp, createCombat, endScenario, setElement } from '../rules/combat.ts'
import { createDb } from './database.ts'
import { act, activeRun, archiveRun, currentRun, deleteRun, reopenRun, startRun, undo, undoCount, undoStep, UNDO_LIMIT } from './runs.ts'
import { startShare } from './sync-store.ts'

let counter = 0
const dbs: ReturnType<typeof createDb>[] = []
function freshDb() {
  const db = createDb(`runs-test-${counter++}`)
  dbs.push(db)
  return db
}
afterEach(async () => {
  await Promise.all(dbs.splice(0).map((db) => db.delete()))
})

const setup = createCombat({
  scenarioId: '1',
  mode: 'tracking',
  level: 1,
  difficulty: 'normal',
  solo: false,
  heroes: [{ classId: 'a', name: 'Ana', level: 1, maxHp: 10 }],
})

const hp = async (db: ReturnType<typeof createDb>, id: string) => (await db.runs.get(id))?.state.figures[0]?.hp

describe('fights in the database', () => {
  it('starts a fight and finds it as the active one', async () => {
    const db = freshDb()
    const id = await startRun(setup, undefined, db)
    expect((await activeRun(db))?.id).toBe(id)
    expect((await db.runs.get(id))?.campaignId).toBeUndefined()
  })

  it('saves every action and undoes them in reverse order', async () => {
    const db = freshDb()
    const id = await startRun(setup, 'c1', db)
    await act(id, 'Ana −3', (s) => changeHp(s, 'hero-1', -3), db)
    await act(id, 'Ana −2', (s) => changeHp(s, 'hero-1', -2), db)
    expect(await hp(db, id)).toBe(5)
    expect(await undo(id, db)).toBe('Ana −2')
    expect(await hp(db, id)).toBe(7)
    expect(await undo(id, db)).toBe('Ana −3')
    expect(await hp(db, id)).toBe(10)
    expect(await undo(id, db)).toBeUndefined()
  })

  it('joins quick taps on the same thing in one step, and only those', async () => {
    const db = freshDb()
    const id = await startRun(setup, undefined, db)
    const tap = (delta: number, group: string) => act(id, (a, b) => `${a.figures[0]!.hp} → ${b.figures[0]!.hp}`, (s) => changeHp(s, 'hero-1', delta), db, group)
    await tap(-1, 'a')
    await tap(-1, 'a')
    await tap(-1, 'b')
    expect(await undoCount(id, db)).toBe(2)
    expect(await undo(id, db)).toBe('8 → 7')
    expect(await undo(id, db)).toBe('10 → 8')
    expect(await hp(db, id)).toBe(10)
    await tap(-1, 'a')
    await tap(1, 'a')
    expect(await undoCount(id, db)).toBe(0)
    await tap(-1, 'a')
    const last = await db.runHistory.toCollection().last()
    await db.runHistory.update(last!.id!, { at: Date.now() - 5000 })
    await tap(-1, 'a')
    expect(await undoCount(id, db)).toBe(2)
  })

  it('an action that changes nothing leaves no undo step', async () => {
    const db = freshDb()
    const id = await startRun(setup, undefined, db)
    await act(id, 'nada', (s) => s, db)
    expect(await undoCount(id, db)).toBe(0)
  })

  it(`keeps only the last ${UNDO_LIMIT} actions`, async () => {
    const db = freshDb()
    const id = await startRun(setup, undefined, db)
    for (let i = 0; i < UNDO_LIMIT + 5; i++) {
      await act(id, `fogo ${i}`, (s) => setElement(s, 'fire', s.elements.fire === 'strong' ? 'inert' : 'strong'), db)
    }
    expect(await undoCount(id, db)).toBe(UNDO_LIMIT)
  })

  it('an ended fight is no longer active, until undone', async () => {
    const db = freshDb()
    const id = await startRun(setup, undefined, db)
    await act(id, 'vitória', (s) => endScenario(s, 'victory'), db)
    expect(await activeRun(db)).toBeUndefined()
    expect((await currentRun(db))?.id).toBe(id)
    await undo(id, db)
    expect((await activeRun(db))?.id).toBe(id)
  })

  it('an archived fight leaves the combat tab but stays stored', async () => {
    const db = freshDb()
    const id = await startRun(setup, undefined, db)
    await act(id, 'vitória', (s) => endScenario(s, 'victory'), db)
    await archiveRun(id, db)
    expect(await currentRun(db)).toBeUndefined()
    expect(await db.runs.count()).toBe(1)
  })

  it('deletes a fight with its history', async () => {
    const db = freshDb()
    const id = await startRun(setup, undefined, db)
    await act(id, 'Ana −1', (s) => changeHp(s, 'hero-1', -1), db)
    await deleteRun(id, db)
    expect(await db.runs.count()).toBe(0)
    expect(await db.runHistory.count()).toBe(0)
  })

  /** Something another phone did: it arrives without going through act. */
  const arrives = async (db: ReturnType<typeof createDb>, id: string, change: (s: typeof setup) => typeof setup) => {
    const run = (await db.runs.get(id))!
    await db.runs.put({ ...run, state: change(run.state) })
  }
  const sharedFight = async () => {
    const db = freshDb()
    const id = await startRun(setup, 'c1', db)
    await startShare({ campaignId: 'c1', remoteId: 'r', uid: 'bia', role: 'player', memberName: 'Bia' }, db)
    return { db, id }
  }

  it('in a shared fight, undoes only what this phone did', async () => {
    const { db, id } = await sharedFight()
    await act(id, 'Ana −3', (s) => changeHp(s, 'hero-1', -3), db)
    await arrives(db, id, (s) => setElement(changeHp(s, 'hero-1', -2), 'fire', 'strong'))
    expect(await undo(id, db)).toBe('Ana −3')
    expect(await hp(db, id)).toBe(8)
    expect((await db.runs.get(id))?.state.elements.fire).toBe('strong')
    expect(await undo(id, db)).toBeUndefined()
  })

  it('in a shared fight, joined taps give back only what this phone took', async () => {
    const { db, id } = await sharedFight()
    const tap = () => act(id, 'Ana', (s) => changeHp(s, 'hero-1', -1), db, 'hp')
    await tap()
    await arrives(db, id, (s) => changeHp(s, 'hero-1', -4))
    await tap()
    expect(await undoCount(id, db)).toBe(1)
    await undo(id, db)
    expect(await hp(db, id)).toBe(6)
  })

  it('in a shared fight, says when it can no longer undo, and goes on to the step before', async () => {
    const { db, id } = await sharedFight()
    await act(id, 'Ana −1', (s) => changeHp(s, 'hero-1', -1), db)
    await act(id, 'Fogo', (s) => setElement(s, 'fire', 'strong'), db)
    await arrives(db, id, (s) => setElement(s, 'fire', 'waning'))
    expect(await undoStep(id, db)).toEqual({ label: 'Fogo', done: false })
    expect((await db.runs.get(id))?.state.elements.fire).toBe('waning')
    expect(await undoStep(id, db)).toEqual({ label: 'Ana −1', done: true })
    expect(await hp(db, id)).toBe(10)
  })

  it('in a shared fight, reopens an ending made on another phone', async () => {
    const { db, id } = await sharedFight()
    await act(id, 'Ana −1', (s) => changeHp(s, 'hero-1', -1), db)
    await arrives(db, id, (s) => endScenario(s, 'victory'))
    await db.runs.update(id, { status: 'ended' })
    await reopenRun(id, db)
    expect((await activeRun(db))?.state).toMatchObject({ phase: 'initiative', figures: [{ hp: 9 }] })
    expect(await undoCount(id, db)).toBe(1)
  })

  it('upgrading from v1 keeps the settings', async () => {
    const { Dexie } = await import('dexie')
    const name = `runs-test-upgrade-${counter++}`
    const old = new Dexie(name)
    old.version(1).stores({ settings: 'id' })
    await old.table('settings').put({ id: 'device', font: 'classic' })
    old.close()
    const db = createDb(name)
    dbs.push(db)
    expect(await db.settings.get('device')).toMatchObject({ font: 'classic' })
    expect(await db.runs.count()).toBe(0)
  })
})
