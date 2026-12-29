import { Dexie, type EntityTable } from 'dexie'
import type { RevealKind } from '../reveal/types.ts'
import type { CombatState } from '../rules/combat.ts'
import type { EndingChoices } from '../rules/ending.ts'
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
  /** Campaign fights, once ended: what the table chose before applying. */
  choices?: EndingChoices
  /** Campaign fights: what the ending changed. Absent until applied. */
  applied?: EndingApplied
}

export type CharacterSnapshot = Pick<CharacterRow, 'id' | 'level' | 'xp' | 'gold' | 'checkmarks' | 'perks' | 'items'>
type CampaignSnapshot = Pick<CampaignRow, 'reputation' | 'prosperityMarks'>

/** Enough to show what an ending changed, and to take it all back. */
export interface EndingApplied {
  at: number
  before: CharacterSnapshot[]
  after: CharacterSnapshot[]
  campaignBefore: CampaignSnapshot
  campaignAfter: CampaignSnapshot
  /** The scenario's progress before, when there was one. */
  progressBefore?: ScenarioProgressRow
  /** Row IDs of the reveals added. */
  revealsAdded: number[]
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
  notes: string
  createdAt: number
  updatedAt: number
}

/** Something revealed in a campaign: "Abrimos este baú", a scenario unlocked, an achievement earned… */
export interface RevealRow {
  id?: number
  campaignId: string
  kind: RevealKind
  contentId: string
  at: number
  /** Where it came from: `number`, `scenario:1`, `chest:7`, `design:7`, `design:scenario:1`. */
  origin: string
  /** Chests only: what was applied to the campaign, so it can be undone. Absent while only opened. */
  applied?: ChestApplied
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
  added: { kind: RevealKind; id: string; rowId?: number }[]
}

export type CharacterStatus = 'active' | 'retired'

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

export type CandlehavenDb = Dexie & {
  settings: EntityTable<SettingsRow, 'id'>
  runs: EntityTable<RunRow, 'id'>
  runHistory: EntityTable<RunHistoryRow, 'id'>
  campaigns: EntityTable<CampaignRow, 'id'>
  reveals: EntityTable<RevealRow, 'id'>
  characters: EntityTable<CharacterRow, 'id'>
  scenarioProgress: Dexie.Table<ScenarioProgressRow, [string, string]>
  device: EntityTable<DeviceRow, 'id'>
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
  return db
}

export const db = createDb()
