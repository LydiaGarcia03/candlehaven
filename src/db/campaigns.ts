/**
 * The only functions that write campaigns, their reveals, characters and scenario progress.
 * Every tap saves at once.
 */
import type { Discoveries, RevealRef } from '../reveal/types.ts'
import {
  advanceToProsperity,
  canLevelUp,
  clampReputation,
  extraAbilityCards,
  MAX_CHARACTER_LEVEL,
  maxStartingLevel,
  minCheckmarks,
  prosperityLevel,
  startingGold,
  xpForLevel,
} from '../rules/campaign.ts'
import { db as defaultDb, type CampaignRow, type CandlehavenDb, type CharacterRow, type RevealRow, type ScenarioStatus } from './database.ts'
import { newId, newReveal } from './reveal-ids.ts'

/** Asks the browser not to clear the database under storage pressure. Not every browser has it. */
async function requestPersistentStorage(): Promise<void> {
  try {
    await globalThis.navigator?.storage?.persist?.()
  } catch {
    // Refused or unsupported: the data still saves, it just may be cleared under pressure.
  }
}

/** Creates a campaign at prosperity 1 and reputation 0. The first campaign asks for persistent storage. */
export async function createCampaign(name: string, db: CandlehavenDb = defaultDb): Promise<string> {
  return createCampaignWithGroup(name, [], db)
}

/** The same, already with the characters of who is going to play, at level 1 and in this order: all of it or nothing. */
export async function createCampaignWithGroup(name: string, group: readonly Pick<NewCharacter, 'player' | 'name' | 'classId'>[], db: CandlehavenDb = defaultDb): Promise<string> {
  const first = (await db.campaigns.count()) === 0
  const id = newId()
  const now = Date.now()
  await db.transaction('rw', db.campaigns, db.characters, async () => {
    await db.campaigns.add({ id, name: name.trim() || 'Nossa campanha', reputation: 0, prosperityMarks: 0, donations: 0, notes: '', createdAt: now, updatedAt: now })
    // The list follows the creation time: one tick apart keeps the order of the table.
    await db.characters.bulkAdd(group.map((member, i) => characterRow(id, member, 1, now + i)))
  })
  if (first) await requestPersistentStorage()
  return id
}

/** All campaigns, the most recently changed first. */
export async function listCampaigns(db: CandlehavenDb = defaultDb): Promise<CampaignRow[]> {
  return (await db.campaigns.toArray()).sort((a, b) => b.updatedAt - a.updatedAt)
}

export async function getCampaign(id: string, db: CandlehavenDb = defaultDb): Promise<CampaignRow | undefined> {
  return db.campaigns.get(id)
}

/** Active characters and scenarios won, for the campaign's summary line. */
export async function campaignCounts(campaignId: string, db: CandlehavenDb = defaultDb): Promise<{ characters: number; won: number }> {
  const [characters, won] = await Promise.all([
    db.characters.where('[campaignId+status]').equals([campaignId, 'active']).count(),
    db.scenarioProgress.where('campaignId').equals(campaignId).filter((p) => p.status === 'completed').count(),
  ])
  return { characters, won }
}

type CampaignChange = Partial<Pick<CampaignRow, 'name' | 'reputation' | 'prosperityMarks' | 'donations' | 'notes'>>

/** Changes the campaign from its stored state. Reputation stays within −20 and +20; marks and donations not below 0. */
export async function updateCampaign(id: string, change: (campaign: CampaignRow) => CampaignChange, db: CandlehavenDb = defaultDb): Promise<void> {
  await db.transaction('rw', db.campaigns, async () => {
    const campaign = await db.campaigns.get(id)
    if (!campaign) throw new Error(`Campanha ${id} não encontrada`)
    const next = { ...campaign, ...change(campaign), updatedAt: Date.now() }
    next.reputation = clampReputation(next.reputation)
    next.prosperityMarks = Math.max(0, Math.trunc(next.prosperityMarks))
    next.donations = Math.max(0, Math.trunc(next.donations))
    await db.campaigns.put(next)
  })
}

/** Records a reveal once. Returns false if it was already there. */
export async function addCampaignReveal(campaignId: string, ref: RevealRef, origin: string, db: CandlehavenDb = defaultDb): Promise<boolean> {
  return db.transaction('rw', db.reveals, db.campaigns, async () => {
    const existing = await db.reveals.where('[campaignId+kind+contentId]').equals([campaignId, ref.kind, ref.id]).first()
    if (existing) return false
    await db.reveals.add(newReveal({ campaignId, kind: ref.kind, contentId: ref.id, at: Date.now(), origin }))
    await db.campaigns.update(campaignId, { updatedAt: Date.now() })
    return true
  })
}

/** The reveals of one kind, oldest first, with where each came from. */
export async function campaignReveals(campaignId: string, kind: RevealRow['kind'], db: CandlehavenDb = defaultDb): Promise<RevealRow[]> {
  return (await db.reveals.where('campaignId').equals(campaignId).toArray()).filter((r) => r.kind === kind).sort((a, b) => a.at - b.at)
}

/** Undoes a reveal record (the screen offers it after revealing). */
export async function removeCampaignReveal(campaignId: string, ref: RevealRef, db: CandlehavenDb = defaultDb): Promise<void> {
  await db.reveals.where('[campaignId+kind+contentId]').equals([campaignId, ref.kind, ref.id]).delete()
}

export async function setScenarioStatus(campaignId: string, scenarioId: string, status: ScenarioStatus, db: CandlehavenDb = defaultDb): Promise<void> {
  await db.transaction('rw', db.scenarioProgress, async () => {
    const current = await db.scenarioProgress.get([campaignId, scenarioId])
    await db.scenarioProgress.put({
      campaignId,
      scenarioId,
      status,
      notes: current?.notes ?? '',
      ...(status === 'completed' ? { wonAt: current?.wonAt ?? Date.now() } : {}),
    })
  })
}

/** What the reveal gate needs for this campaign: its reveals, the scenarios won and the prosperity level. */
export async function campaignDiscoveries(campaignId: string, db: CandlehavenDb = defaultDb): Promise<Discoveries> {
  const [campaign, reveals, progress] = await Promise.all([
    db.campaigns.get(campaignId),
    db.reveals.where('campaignId').equals(campaignId).toArray(),
    db.scenarioProgress.where('campaignId').equals(campaignId).toArray(),
  ])
  return {
    reveals: reveals.map((r) => ({ kind: r.kind, id: r.contentId })),
    completedScenarios: progress
      .filter((p) => p.status === 'completed')
      .sort((a, b) => (a.wonAt ?? 0) - (b.wonAt ?? 0))
      .map((p) => p.scenarioId),
    prosperity: prosperityLevel(campaign?.prosperityMarks ?? 0),
  }
}

export interface NewCharacter {
  player: string
  name: string
  classId: string
  level: number
  personalQuest?: string
  retiredBefore?: number
}

function characterRow(campaignId: string, { player, name, classId }: Pick<NewCharacter, 'player' | 'name' | 'classId'>, level: number, at: number): CharacterRow {
  return {
    id: newId(),
    campaignId,
    player: player.trim(),
    name: name.trim(),
    classId,
    level,
    xp: xpForLevel(level),
    gold: startingGold(level),
    checkmarks: 0,
    perks: [],
    items: [],
    cards: [],
    notes: '',
    status: 'active',
    createdAt: at,
    updatedAt: at,
  }
}

/**
 * Creates a character at a level up to the prosperity, with that level's minimum XP and 15 × (level + 1) gold
 * (docs/regras.md, "Evolução"). Cards and perks of the levels above 1 are chosen on the sheet.
 */
export async function createCharacter(campaignId: string, input: NewCharacter, db: CandlehavenDb = defaultDb): Promise<string> {
  return db.transaction('rw', db.campaigns, db.characters, async () => {
    const campaign = await db.campaigns.get(campaignId)
    if (!campaign) throw new Error(`Campanha ${campaignId} não encontrada`)
    const level = Math.min(Math.max(1, Math.trunc(input.level)), maxStartingLevel(campaign.prosperityMarks))
    const now = Date.now()
    const row = characterRow(campaignId, input, level, now)
    if (input.personalQuest !== undefined) row.personalQuest = input.personalQuest
    if (input.retiredBefore) row.retiredBefore = input.retiredBefore
    await db.characters.add(row)
    await db.campaigns.update(campaignId, { updatedAt: now })
    return row.id
  })
}

/** Whether any campaign on this device has someone to play with. */
export async function hasActiveCharacters(db: CandlehavenDb = defaultDb): Promise<boolean> {
  return (await db.characters.filter((c) => c.status === 'active').first()) !== undefined
}

export async function campaignCharacters(campaignId: string, status: CharacterRow['status'] = 'active', db: CandlehavenDb = defaultDb): Promise<CharacterRow[]> {
  return (await db.characters.where('[campaignId+status]').equals([campaignId, status]).toArray()).sort((a, b) => a.createdAt - b.createdAt)
}

export interface PlayedCampaign {
  id: string
  name: string
  characters: { id: string; name: string }[]
}

/** The campaigns these characters are active in, each with its own of them: where a one-off fight could be applied. */
export async function campaignsOf(characterIds: readonly string[], db: CandlehavenDb = defaultDb): Promise<PlayedCampaign[]> {
  const characters = (await db.characters.bulkGet([...characterIds])).flatMap((c) => (c?.status === 'active' ? [c] : []))
  const campaigns = await db.campaigns.bulkGet([...new Set(characters.map((c) => c.campaignId))])
  return campaigns.flatMap((c) =>
    c ? [{ id: c.id, name: c.name, characters: characters.filter((x) => x.campaignId === c.id).map(({ id, name }) => ({ id, name })) }] : [],
  )
}

type CharacterChange = Partial<Omit<CharacterRow, 'id' | 'campaignId' | 'classId' | 'createdAt' | 'updatedAt'>>

/**
 * Changes a character from its stored state, within the limits of docs/regras.md: XP never below the minimum of the
 * level, gold never negative, and no checkmark lost that would cost an earned perk.
 */
export async function updateCharacter(id: string, change: (character: CharacterRow) => CharacterChange, db: CandlehavenDb = defaultDb): Promise<void> {
  await db.transaction('rw', db.characters, async () => {
    const character = await db.characters.get(id)
    if (!character) throw new Error(`Personagem ${id} não encontrado`)
    const next = { ...character, ...change(character), updatedAt: Date.now() }
    next.level = Math.min(MAX_CHARACTER_LEVEL, Math.max(1, Math.trunc(next.level)))
    next.xp = Math.max(xpForLevel(next.level), Math.trunc(next.xp))
    next.gold = Math.max(0, Math.trunc(next.gold))
    next.checkmarks = Math.max(minCheckmarks(character.checkmarks), Math.trunc(next.checkmarks))
    await db.characters.put(next)
  })
}

/**
 * Prosperity rose above this character's level: the player may advance it to the prosperity level, with the XP
 * raised to that level's minimum. Returns false when the character is not below the prosperity level.
 */
export async function advanceToCampaignProsperity(characterId: string, db: CandlehavenDb = defaultDb): Promise<boolean> {
  return db.transaction('rw', db.campaigns, db.characters, async () => {
    const character = await db.characters.get(characterId)
    const campaign = character && (await db.campaigns.get(character.campaignId))
    if (!character || !campaign) return false
    const next = advanceToProsperity(character.level, character.xp, prosperityLevel(campaign.prosperityMarks))
    if (!next) return false
    await db.characters.put({ ...character, ...next, updatedAt: Date.now() })
    return true
  })
}

/**
 * Levels a character up by one (only when the XP allows it), adding the new ability card when one is given.
 * Returns false when the XP does not reach the next level.
 */
export async function levelUpCharacter(characterId: string, cardId: string | undefined, db: CandlehavenDb = defaultDb): Promise<boolean> {
  return db.transaction('rw', db.characters, async () => {
    const character = await db.characters.get(characterId)
    if (!character || !canLevelUp(character.level, character.xp)) return false
    const cards = cardId === undefined || character.cards.includes(cardId) ? character.cards : [...character.cards, cardId]
    await db.characters.put({ ...character, level: character.level + 1, cards, updatedAt: Date.now() })
    return true
  })
}

/** Adds an ability card chosen for a level already reached (after advancing with the prosperity). */
export async function addCharacterCard(characterId: string, cardId: string, db: CandlehavenDb = defaultDb): Promise<void> {
  await db.transaction('rw', db.characters, async () => {
    const character = await db.characters.get(characterId)
    if (!character || character.cards.includes(cardId) || character.cards.length >= extraAbilityCards(character.level)) return
    await db.characters.put({ ...character, cards: [...character.cards, cardId], updatedAt: Date.now() })
  })
}

/** Chooses the base modifier deck, or frees it. A number another active character of the campaign has is refused. */
export async function setPlayerNumber(id: string, playerNumber: number | undefined, db: CandlehavenDb = defaultDb): Promise<void> {
  await db.transaction('rw', db.characters, async () => {
    const character = await db.characters.get(id)
    if (!character) throw new Error(`Personagem ${id} não encontrado`)
    const { playerNumber: _old, ...rest } = character
    if (playerNumber === undefined) {
      await db.characters.put({ ...rest, updatedAt: Date.now() })
      return
    }
    const others = await campaignCharacters(character.campaignId, 'active', db)
    if (others.some((o) => o.id !== id && o.playerNumber === playerNumber)) return
    await db.characters.put({ ...rest, playerNumber, updatedAt: Date.now() })
  })
}

/** Records the number of the personal quest card kept, or takes it back. */
export async function setPersonalQuest(id: string, questId: string | undefined, db: CandlehavenDb = defaultDb): Promise<void> {
  await db.transaction('rw', db.characters, async () => {
    const character = await db.characters.get(id)
    if (!character) throw new Error(`Personagem ${id} não encontrado`)
    const { personalQuest: _old, ...rest } = character
    await db.characters.put({ ...rest, ...(questId === undefined ? {} : { personalQuest: questId }), updatedAt: Date.now() })
  })
}

export async function getCharacter(id: string, db: CandlehavenDb = defaultDb): Promise<CharacterRow | undefined> {
  return db.characters.get(id)
}

/** Opening a campaign makes it the current one: the Personagens tab and the list follow it. */
export async function openCampaign(id: string, db: CandlehavenDb = defaultDb): Promise<void> {
  await db.campaigns.update(id, { updatedAt: Date.now() })
}

/** The campaign opened last, if any. */
export async function currentCampaign(db: CandlehavenDb = defaultDb): Promise<CampaignRow | undefined> {
  return (await listCampaigns(db))[0]
}

/** Removes a campaign with everything in it: reveals, characters, progress and fights. The screen confirms first. */
export async function deleteCampaign(id: string, db: CandlehavenDb = defaultDb): Promise<void> {
  await db.transaction('rw', [db.campaigns, db.reveals, db.characters, db.scenarioProgress, db.runs, db.runHistory, db.shares, db.shadows, db.outbox, db.feed], async () => {
    const runIds = (await db.runs.where('campaignId').equals(id).primaryKeys()) as string[]
    await db.runHistory.where('runId').anyOf(runIds).delete()
    await db.runs.bulkDelete(runIds)
    // A one-off fight applied to it has nothing left to show.
    await db.runs.filter((r) => r.applied?.campaignId === id).modify({ status: 'archived' })
    await db.scenarioProgress.where('campaignId').equals(id).delete()
    await db.characters.where('campaignId').equals(id).delete()
    await db.reveals.where('campaignId').equals(id).delete()
    await db.campaigns.delete(id)
    await db.shares.delete(id)
    await db.shadows.where('campaignId').equals(id).delete()
    await db.outbox.delete(id)
    await db.feed.where('campaignId').equals(id).delete()
  })
}
