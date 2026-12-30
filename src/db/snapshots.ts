/** The characters as they are, to show what an ending or an event changed and to take it back. */
import type { CandlehavenDb, CharacterRow, CharacterSnapshot } from './database.ts'

export const snapshot = (c: CharacterRow): CharacterSnapshot => ({
  id: c.id,
  level: c.level,
  xp: c.xp,
  gold: c.gold,
  checkmarks: c.checkmarks,
  perks: [...c.perks],
  items: [...c.items],
})

/** Snapshots as text, whatever the order of the items or the holes in the perks: a shared campaign may reorder them. */
export const comparable = (list: readonly CharacterSnapshot[]) =>
  JSON.stringify(
    [...list]
      .sort((a, b) => a.id.localeCompare(b.id))
      .map((c) => [
        [c.id, c.level, c.xp, c.gold, c.checkmarks],
        [...c.items].sort(),
        Array.from(c.perks, (n) => n ?? 0).flatMap((n, i) => (n > 0 ? [[i, n]] : [])),
      ]),
  )

export const charactersOf = async (db: CandlehavenDb, campaignId: string) =>
  (await db.characters.where('campaignId').equals(campaignId).toArray()).sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id))
