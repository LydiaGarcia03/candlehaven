import { Dexie, type EntityTable } from 'dexie'
import type { RevealKind } from '../reveal/types.ts'
import type { CombatState } from '../rules/combat.ts'
import type { EndingChoices } from '../rules/ending.ts'
import type { EventChoices, EventTable, NextEffects } from '../rules/events.ts'
import type { Happening } from '../rules/happenings.ts'
import type { OpeningTarget } from '../rules/openings.ts'
import type { SharedState } from '../sync/merge.ts'
import type { Claim, InviteRole, Role } from '../sync/types.ts'
import type { UndoOp } from '../sync/undo.ts'
import type { EntityType } from '../sync/wire.ts'
import { giveSyncIds } from './reveal-ids.ts'
import type { Settings } from './settings-schema.ts'
import type { EntityChange } from './sync-store.ts'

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
  /** Campaign fights: how many times it was ended, so agreeing to end it does not count again after going back. */
  endings?: number
  /** Once ended: what the table chose before applying. */
  choices?: EndingChoices
  /** What the ending changed in the campaign. Absent until applied, which a one-off fight only is if the table asks. */
  applied?: EndingApplied
  /** Shared campaigns: who reserved applying the ending, or taking it back. */
  busy?: Claim
}

export type CharacterSnapshot = Pick<CharacterRow, 'id' | 'level' | 'xp' | 'gold' | 'checkmarks' | 'perks' | 'items'>
type CampaignSnapshot = Pick<CampaignRow, 'reputation' | 'prosperityMarks'>

/** Enough to show what an ending changed, and to take it all back. */
export interface EndingApplied {
  at: number
  /** One-off fights: the campaign the table chose to apply it to. The fight itself stays out of the campaign. */
  campaignId?: string
  /** Applied as casual mode: the scenario was not won by it, and no city visit came with it. */
  casual?: true
  before: CharacterSnapshot[]
  after: CharacterSnapshot[]
  campaignBefore: CampaignSnapshot
  campaignAfter: CampaignSnapshot
  /** The scenario's progress before, when there was one. */
  progressBefore?: ScenarioProgressRow
  /** The visit to the city before this ending started a new one, when there was one. */
  visitBefore?: CityVisit
  /** The reveals added, by syncId. */
  revealsAdded: string[]
  chests: string[]
  /** Reward items sold at once: already owned, or no copy left. */
  sold: { characterId: string; item: string }[]
  newScenarios: string[]
}

/** Things about this device, not about a campaign: when it was last backed up, and what the last import replaced. */
export interface DeviceRow {
  id: 'lastBackup' | 'beforeImport'
  at: number
  data?: unknown
}

/** One step of Desfazer: the state before an action. Only the last UNDO_LIMIT per run are kept. */
export interface RunHistoryRow {
  id?: number
  runId: string
  at: number
  /** What the action did, in pt-BR, for the "Desfeito: …" notice. */
  label: string
  before: CombatState
  /** How to take back this action alone, in a shared fight. Absent in steps from before this was kept. */
  back?: UndoOp[]
  /** Quick taps on the same thing share this and count as one step. */
  group?: string
}

/**
 * A campaign: only progress and IDs; the content comes from the game data. Prosperity is stored as marks
 * (the level comes from rules/campaign.ts). Achievements, unlocked classes and items are reveals.
 */
export interface CampaignRow {
  id: string
  name: string
  reputation: number
  prosperityMarks: number
  /** Gold given to the Great Oak sanctuary, in total. */
  donations: number
  /** The visit to the city under way. Absent until the first ending applied. */
  visit?: CityVisit
  /** Boxes and envelopes opened, by the condition that told to (rules/openings.ts), or `box-<class>` when by hand. */
  opened?: Record<string, OpeningRecord>
  notes: string
  createdAt: number
  updatedAt: number
}

/** One condition already carried out, with enough to show it and take it back. */
export interface OpeningRecord {
  at: number
  target?: OpeningTarget
  /** It had been opened before for another reason. */
  already: boolean
  events: string[]
  /** The reveals added, by syncId. */
  reveals: string[]
}

/** Each scenario applied to the campaign starts a visit, named after its fight. */
export interface CityVisit {
  id: string
  /** The scenario played before it. */
  scenarioId: string
}

/** Something revealed in a campaign: "Abrimos este baú", a scenario unlocked, an achievement earned… */
export interface RevealRow {
  id?: number
  /** The same on every device of a shared campaign (reveal-ids.ts). */
  syncId: string
  campaignId: string
  kind: RevealKind
  contentId: string
  at: number
  /**
   * Where it came from: `number`, `scenario:1`, `chest:7`, `design:7`, `design:scenario:1`, `event:city-01`. An event's
   * option has `event`, or `event:city-01-B` when option B sent to it.
   */
  origin: string
  /** Chests only: what was applied to the campaign, so it can be undone. Absent while only opened. */
  applied?: ChestApplied
  /** Shared campaigns: who reserved applying it, or taking it back. */
  busy?: Claim
}

/** The option chosen on an event card, as stored: a reveal with what the table chose and what it changed. */
export interface EventPlayRow extends Omit<RevealRow, 'applied'> {
  kind: 'eventOutcome'
  /** The visit to the city it was read in, or right after (visitOf in city.ts). Absent in records from before visits were kept. */
  visit?: string
  choices?: EventChoices
  applied?: EventApplied
}

/** Enough to show what an event changed, to take it back, and to start the next fight with what it left. */
export interface EventApplied {
  at: number
  /** Who was in the party. */
  party: string[]
  before: CharacterSnapshot[]
  after: CharacterSnapshot[]
  campaignBefore: CampaignSnapshot
  campaignAfter: CampaignSnapshot
  /** The reveals added, by syncId. */
  revealsAdded: string[]
  achievements: string[]
  scenarios: string[]
  sold: { characterId: string; item: string }[]
  next: NextEffects
  table: EventTable
  /** The outcomes that applied, by reading. */
  outcomes: number[][]
  /** The fight that started with `next`. */
  usedIn?: string
}

export interface ChestApplied {
  /** Who opened it; absent when nobody on the list did. */
  characterId?: string
  /** Gold received, sales of repeated items included. */
  gold: number
  xp: number
  checkmarks: number
  /** Items kept by whoever opened it. */
  items: string[]
  /** Items sold at once: whoever opened it already had one, or no copy was left. */
  sold: string[]
  /** Reveals this chest added (items and scenarios). */
  added: { kind: RevealKind; id: string; syncId?: string }[]
}

export type CharacterStatus = 'active' | 'retired'

/** What a retirement changed, to show it and take it back. Never says which quest it was. */
export interface Retirement {
  at: number
  /** Gold lost, and items back in the shop. */
  gold: number
  items: string[]
  equipped?: string[]
  /** What the quest told to open. */
  target?: OpeningTarget
  /** Event cards to add, only the first time the class retires. */
  events: string[]
}

/** A character. Health and hand size come from the class and level. */
export interface CharacterRow {
  id: string
  campaignId: string
  player: string
  name: string
  classId: string
  level: number
  xp: number
  gold: number
  /** Battle goal checkmarks, in total. */
  checkmarks: number
  /** Marked boxes per perk, by the perk's index in the class's list. */
  perks: number[]
  /** 1 to 4: the number printed on the base attack modifier deck this character uses. Absent until chosen. */
  playerNumber?: number
  /** IDs of owned items. */
  items: string[]
  /** Items taken into the next scenario. Absent until chosen the first time. */
  equipped?: string[]
  /** IDs of the ability cards in the character's pool, beyond the level 1 and X cards. */
  cards: string[]
  /** IDs of the cards chosen for the hand (from the pool). Absent until chosen the first time. */
  hand?: string[]
  /** The personal quest kept, by card ID. Only its owner sees it. */
  personalQuest?: string
  /** How many characters this player had retired when this one was created: one more perk for each. */
  retiredBefore?: number
  /** Only for the retired. */
  retirement?: Retirement
  /** The last visit in which this character donated to the sanctuary (visitOf in city.ts). */
  donatedIn?: string
  /** Blessing cards from donations, waiting for this character's next scenario. */
  blessings?: number
  notes: string
  status: CharacterStatus
  createdAt: number
  updatedAt: number
}

export type ScenarioStatus = 'available' | 'completed' | 'blocked'

export interface ScenarioProgressRow {
  campaignId: string
  scenarioId: string
  status: ScenarioStatus
  notes: string
  /** When it was won: achievements are gained, lost and replaced in this order. */
  wonAt?: number
}

/** A campaign shared through Firestore, as seen from this device. */
export interface ShareRow {
  campaignId: string
  /** The campaign's ID on the server: a new one each time it is shared. */
  remoteId: string
  /** This device's anonymous login. */
  uid: string
  role: Role
  /** What the table calls this person. */
  memberName: string
  /** Owner only: the invites in use, and the ones replaced, to erase when the sharing stops. */
  invites?: Record<InviteRole, string>
  oldInvites?: string[]
  /** Removed, or no longer shared: the campaign here is a still copy. */
  ended?: boolean
  /** Number of the last batch made here. */
  seq: number
}

/** The last state of a shared record known to be on the server. */
export interface ShadowRow extends SharedState {
  campaignId: string
  entityId: string
  type: EntityType
}

/** A batch being sent, kept until the server confirms it. One per campaign. */
export interface OutboxRow {
  campaignId: string
  seq: number
  changes: EntityChange[]
}

/** One line of "Acabou de acontecer", in a campaign this device only follows. */
export interface FeedRow {
  id?: number
  campaignId: string
  runId: string
  at: number
  /** The login of who did it. Absent when several changes arrived together. */
  by?: string
  what: Happening
}

export type CandlehavenDb = Dexie & {
  settings: EntityTable<SettingsRow, 'id'>
  runs: EntityTable<RunRow, 'id'>
  runHistory: EntityTable<RunHistoryRow, 'id'>
  campaigns: EntityTable<CampaignRow, 'id'>
  reveals: EntityTable<RevealRow, 'id'>
  characters: EntityTable<CharacterRow, 'id'>
  scenarioProgress: Dexie.Table<ScenarioProgressRow, [string, string]>
  device: EntityTable<DeviceRow, 'id'>
  shares: EntityTable<ShareRow, 'campaignId'>
  shadows: Dexie.Table<ShadowRow, [string, string]>
  outbox: EntityTable<OutboxRow, 'campaignId'>
  feed: EntityTable<FeedRow, 'id'>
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
  // v3: campaigns, their reveals, characters and scenario progress. New tables only: nothing to migrate.
  db.version(3).stores({
    campaigns: 'id, updatedAt',
    reveals: '++id, campaignId, [campaignId+kind+contentId]',
    characters: 'id, campaignId, [campaignId+status]',
    scenarioProgress: '[campaignId+scenarioId], campaignId',
  })
  // v4: backup notes of this device. New table only: nothing to migrate.
  db.version(4).stores({
    device: 'id',
  })
  // v5: sharing. Every reveal gets an ID that is the same on all devices.
  db.version(5)
    .stores({
      reveals: '++id, campaignId, [campaignId+kind+contentId], [campaignId+syncId]',
      shares: 'campaignId',
      shadows: '[campaignId+entityId], campaignId',
      outbox: 'campaignId',
    })
    .upgrade(async (tx) => {
      const reveals = (await tx.table('reveals').toArray()) as RevealRow[]
      const runs = (await tx.table('runs').toArray()) as RunRow[]
      giveSyncIds(reveals, runs)
      await tx.table('reveals').bulkPut(reveals)
      await tx.table('runs').bulkPut(runs)
    })
  // v6: what just happened in a followed fight. New table only: nothing to migrate.
  db.version(6).stores({
    feed: '++id, campaignId, runId',
  })
  return db
}

export const db = createDb()
