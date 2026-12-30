/** The shape of each row, to check what comes from outside: a backup file or another device. */
import { z } from 'zod'

const count = z.number().int()
const looseState = z.looseObject({
  scenarioId: z.string(),
  mode: z.enum(['tracking', 'calculated']),
  level: count,
  round: count,
  phase: z.enum(['initiative', 'turns', 'ended']),
  acted: z.array(z.string()),
  elements: z.record(z.string(), z.string()),
  openedRooms: z.array(z.string()),
  appliedChests: z.array(z.string()),
  figures: z.array(z.looseObject({ key: z.string(), kind: z.enum(['hero', 'monster', 'summon']), hp: z.number(), maxHp: z.number(), conditions: z.array(z.unknown()) })),
  monsterGroups: z.record(z.string(), z.unknown()),
  reveals: z.array(z.object({ kind: z.string(), id: z.string() })),
})

const campaign = z.looseObject({
  id: z.string().min(1),
  name: z.string(),
  reputation: count.min(-20).max(20),
  prosperityMarks: count.min(0),
  donations: count.min(0),
  visit: z.looseObject({ id: z.string(), scenarioId: z.string() }).optional(),
  opened: z.record(z.string(), z.looseObject({ at: z.number(), already: z.boolean(), events: z.array(z.string()), reveals: z.array(z.string()) })).optional(),
  notes: z.string(),
  createdAt: z.number(),
  updatedAt: z.number(),
})

const character = z.looseObject({
  id: z.string().min(1),
  campaignId: z.string(),
  player: z.string(),
  name: z.string(),
  classId: z.string(),
  level: count.min(1).max(9),
  xp: count.min(0),
  gold: count.min(0),
  checkmarks: count.min(0),
  // A perk never marked may be a hole in the array, which JSON writes as null.
  perks: z.array(count.min(0).nullable().transform((n) => n ?? 0)),
  playerNumber: count.min(1).max(4).optional(),
  items: z.array(z.string()),
  equipped: z.array(z.string()).optional(),
  cards: z.array(z.string()),
  hand: z.array(z.string()).optional(),
  personalQuest: z.string().optional(),
  donatedIn: z.string().optional(),
  retiredBefore: count.min(0).optional(),
  retirement: z.looseObject({ at: z.number(), gold: count.min(0), items: z.array(z.string()), events: z.array(z.string()) }).optional(),
  blessings: count.min(0).optional(),
  notes: z.string(),
  status: z.enum(['active', 'retired']),
  createdAt: z.number(),
  updatedAt: z.number(),
})

const reveal = z.looseObject({
  id: count.optional(),
  campaignId: z.string(),
  kind: z.enum(['scenario', 'chest', 'class', 'item', 'eventOutcome', 'envelope', 'achievement', 'personalQuest']),
  contentId: z.string(),
  at: z.number(),
  origin: z.string(),
})

const progress = z.looseObject({ campaignId: z.string(), scenarioId: z.string(), status: z.enum(['available', 'completed', 'blocked']), notes: z.string() })

const run = z.looseObject({
  id: z.string().min(1),
  campaignId: z.string().optional(),
  status: z.enum(['active', 'ended', 'archived']),
  createdAt: z.number(),
  updatedAt: z.number(),
  state: looseState,
})

export const ROW_SCHEMAS = { campaign, character, reveal, progress, run }
