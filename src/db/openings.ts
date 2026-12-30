/** Opening boxes and envelopes: what each condition revealed, once per campaign, and taking it back. */
import type { RevealKind } from '../reveal/types.ts'
import type { Opening } from '../rules/openings.ts'
import { db as defaultDb, type CandlehavenDb, type OpeningRecord } from './database.ts'
import { newReveal } from './reveal-ids.ts'

/** A box opened by hand, for a reason the app does not know. */
export const boxOpening = (classId: string): Opening => ({ id: `box-${classId}`, reason: { type: 'donations' }, target: { kind: 'class', id: classId }, already: false, events: [] })

/** Carries out one condition. False, changing nothing, if it already was. */
export async function openNow(campaignId: string, { id, target, already, events, achievement }: Omit<Opening, 'reason'>, db: CandlehavenDb = defaultDb): Promise<boolean> {
  return db.transaction('rw', db.campaigns, db.reveals, async () => {
    const campaign = await db.campaigns.get(campaignId)
    if (!campaign || campaign.opened?.[id]) return false
    const now = Date.now()
    const reveals: string[] = []
    const reveal = async (kind: RevealKind, contentId: string) => {
      if (await db.reveals.where('[campaignId+kind+contentId]').equals([campaignId, kind, contentId]).first()) return
      const row = newReveal({ campaignId, kind, contentId, at: now, origin: `opening:${id}` })
      await db.reveals.add(row)
      reveals.push(row.syncId)
    }
    if (target && !already) await reveal(target.kind, target.id)
    if (achievement) await reveal('achievement', achievement)
    const record: OpeningRecord = { at: now, already, events, reveals, ...(target ? { target } : {}) }
    await db.campaigns.put({ ...campaign, opened: { ...campaign.opened, [id]: record }, updatedAt: now })
    return true
  })
}

/** Takes it back. False, changing nothing, when someone already plays with the class of the box. */
export async function undoOpening(campaignId: string, id: string, db: CandlehavenDb = defaultDb): Promise<boolean> {
  return db.transaction('rw', db.campaigns, db.reveals, db.characters, async () => {
    const campaign = await db.campaigns.get(campaignId)
    const record = campaign?.opened?.[id]
    if (!campaign || !record) return false
    const { target } = record
    if (target?.kind === 'class' && !record.already && (await db.characters.where('campaignId').equals(campaignId).filter((c) => c.classId === target.id).count()) > 0) return false
    const added = new Set(record.reveals)
    await db.reveals.where('campaignId').equals(campaignId).filter((r) => added.has(r.syncId)).delete()
    const { [id]: _gone, ...left } = campaign.opened ?? {}
    const { opened: _all, ...rest } = campaign
    await db.campaigns.put({ ...rest, ...(Object.keys(left).length > 0 ? { opened: left } : {}), updatedAt: Date.now() })
    return true
  })
}
