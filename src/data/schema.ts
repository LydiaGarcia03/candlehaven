/**
 * Zod schemas for the game data, shared by scripts/import-data.mjs (validation) and the app (types).
 * The source is Gloomhaven Secretariat, data/gh/. Fields the app does not use yet are kept as they are
 * (loose objects), so a new field in the source never breaks the import.
 *
 * Only src/reveal/ may read the generated data in src/data/gh/; anyone may import these types.
 */
import { z } from 'zod'

const numOrStr = z.union([z.number(), z.string()])

/** A card or ability action. Trees of these appear in abilities, items, monster stats and rules. */
export const actionSchema = z.looseObject({
  type: z.string(),
  value: numOrStr.optional(),
  valueType: z.string().optional(),
  small: z.boolean().optional(),
  enhancementTypes: z.array(z.string()).optional(),
  valueObject: z.unknown().optional(),
  get subActions() {
    return z.array(actionSchema).optional()
  },
})
export type GameAction = z.infer<typeof actionSchema>

// ---------------------------------------------------------------- classes

export const abilityCardSchema = z.looseObject({
  name: z.string(),
  cardId: z.number(),
  level: numOrStr,
  initiative: z.number(),
  actions: z.array(actionSchema),
  bottomActions: z.array(actionSchema),
  lost: z.boolean().optional(),
  bottomLost: z.boolean().optional(),
})

export const classSourceSchema = z.looseObject({
  name: z.string(),
  edition: z.string(),
  characterClass: z.string().optional(),
  handSize: z.number(),
  color: z.string().optional(),
  spoiler: z.boolean().optional(),
  unlockEvent: z.string().optional(),
  retireEvent: z.string().optional(),
  stats: z.array(z.object({ level: z.number(), health: z.number() })),
  perks: z.array(z.looseObject({ type: z.string(), count: z.number() })),
  availableSummons: z.array(z.looseObject({ name: z.string(), cardId: z.string() })).optional(),
})

export const classDeckSourceSchema = z.looseObject({
  name: z.string(),
  edition: z.string(),
  abilities: z.array(abilityCardSchema),
})

export type ClassSource = z.infer<typeof classSourceSchema>

/** A class with its ability cards. */
export const gameClassSchema = classSourceSchema.extend({ abilities: z.array(abilityCardSchema) })
export type GameClass = z.infer<typeof gameClassSchema>

// ---------------------------------------------------------------- monsters

export const monsterStatSchema = z.looseObject({
  level: z.number(),
  type: z.string().optional(),
  health: numOrStr,
  attack: numOrStr.optional(),
  movement: z.number().optional(),
  range: z.number().optional(),
  actions: z.array(actionSchema).optional(),
})

export const monsterSourceSchema = z.looseObject({
  name: z.string(),
  edition: z.string(),
  count: z.number().optional(),
  deck: z.string().optional(),
  boss: z.boolean().optional(),
  hidden: z.boolean().optional(),
  flying: z.boolean().optional(),
  standeeShare: z.string().optional(),
  baseStat: z.looseObject({}).optional(),
  stats: z.array(monsterStatSchema).optional(),
})

export const monsterAbilitySchema = z.looseObject({
  cardId: z.number().optional(),
  initiative: z.number(),
  actions: z.array(actionSchema),
  shuffle: z.boolean().optional(),
})

export const monsterDeckSchema = z.looseObject({
  name: z.string(),
  edition: z.string(),
  abilities: z.array(monsterAbilitySchema),
})
export type MonsterDeck = z.infer<typeof monsterDeckSchema>

export const gameMonsterSchema = monsterSourceSchema.extend({
  /** Name of the ability deck: the `deck` field, or the monster's own name. */
  deckName: z.string(),
})
export type GameMonster = z.infer<typeof gameMonsterSchema>

// ---------------------------------------------------------------- scenarios

/**
 * A monster in a room. `name` may carry an adjustment after a colon (e.g. `x:+1`);
 * the part before it is the monster ID. `type` is the same for every party size;
 * otherwise `player2`..`player4` say normal, elite or absent.
 */
export const roomMonsterSchema = z.looseObject({
  name: z.string(),
  type: z.string().optional(),
  player2: z.string().optional(),
  player3: z.string().optional(),
  player4: z.string().optional(),
  marker: z.string().optional(),
})

export const roomSchema = z.looseObject({
  roomNumber: z.number(),
  ref: z.string().optional(),
  initial: z.boolean().optional(),
  rooms: z.array(z.number()).optional(),
  monster: z.array(roomMonsterSchema).optional(),
  /** Chest numbers (treasures.json, 1-based) or "G" for goal treasure. */
  treasures: z.array(numOrStr).optional(),
  objectives: z.array(numOrStr).optional(),
  marker: numOrStr.optional(),
})

export const scenarioRewardsSchema = z.looseObject({
  gold: z.number().optional(),
  experience: z.number().optional(),
  prosperity: z.number().optional(),
  reputation: z.number().optional(),
  globalAchievements: z.array(z.string()).optional(),
  partyAchievements: z.array(z.string()).optional(),
  lostPartyAchievements: z.array(z.string()).optional(),
  items: z.array(z.string()).optional(),
  itemDesigns: z.array(z.string()).optional(),
  unlockCharacter: z.string().optional(),
  envelopes: z.array(z.string()).optional(),
  events: z.array(z.string()).optional(),
})

export const scenarioSourceSchema = z.looseObject({
  index: z.string(),
  name: z.string(),
  edition: z.string(),
  group: z.string().optional(),
  initial: z.boolean().optional(),
  random: z.boolean().optional(),
  solo: z.string().optional(),
  spoiler: z.boolean().optional(),
  unlocks: z.array(z.string()).optional(),
  links: z.array(z.string()).optional(),
  blocks: z.array(z.string()).optional(),
  requires: z.array(z.array(z.string())).optional(),
  requirements: z.array(z.looseObject({ party: z.array(z.string()).optional(), global: z.array(z.string()).optional() })).optional(),
  rewards: scenarioRewardsSchema.optional(),
  monsters: z.array(z.string()).optional(),
  allies: z.array(z.string()).optional(),
  rooms: z.array(roomSchema).optional(),
  rules: z.array(z.looseObject({ round: z.string() })).optional(),
  objectives: z.array(z.looseObject({ name: z.string() })).optional(),
})

export const sectionSourceSchema = z.looseObject({
  index: z.string(),
  name: z.string(),
  edition: z.string(),
  group: z.string().optional(),
  parent: z.string().optional(),
  parentSections: z.array(z.array(z.string())).optional(),
  conclusion: z.boolean().optional(),
  monsters: z.array(z.string()).optional(),
  rooms: z.array(roomSchema).optional(),
  rules: z.array(z.looseObject({ round: z.string() })).optional(),
  rewards: z.looseObject({}).optional(),
})

export const gameScenarioSchema = scenarioSourceSchema.extend({
  /** Unique ID: the index for main scenarios. */
  id: z.string(),
})
export type GameScenario = z.infer<typeof gameScenarioSchema>

export const gameSectionSchema = sectionSourceSchema.extend({
  id: z.string(),
  /** ID of the scenario this section belongs to. */
  scenarioId: z.string(),
})
export type GameSection = z.infer<typeof gameSectionSchema>

// ---------------------------------------------------------------- items, chests, cards

export const gameItemSchema = z.looseObject({
  id: z.number(),
  name: z.string(),
  cost: z.number(),
  count: z.number(),
  edition: z.string(),
  slot: z.string(),
  unlockProsperity: z.number().optional(),
  spent: z.boolean().optional(),
  consumed: z.boolean().optional(),
  minusOne: z.number().optional(),
  actions: z.array(actionSchema).optional(),
})
export type GameItem = z.infer<typeof gameItemSchema>

/** A chest's rewards, e.g. `gold:15` or `item:12|experience:5`. */
export const treasureSourceSchema = z.string()

export const chestRewardSchema = z.object({ type: z.string(), value: z.string().optional() })
export type ChestReward = z.infer<typeof chestRewardSchema>

export const gameChestSchema = z.object({ id: z.number(), rewards: z.array(chestRewardSchema) })
export type GameChest = z.infer<typeof gameChestSchema>

export const personalQuestSchema = z.looseObject({
  cardId: z.string(),
  requirements: z.array(z.looseObject({ name: z.string(), counter: z.number() })),
  unlockCharacter: z.string().optional(),
  openEnvelope: z.string().optional(),
})
export type GamePersonalQuest = z.infer<typeof personalQuestSchema>

export const battleGoalSchema = z.looseObject({ cardId: z.string(), name: z.string(), checks: z.number() })
export type GameBattleGoal = z.infer<typeof battleGoalSchema>

export const eventSchema = z.looseObject({
  cardId: z.string(),
  edition: z.string(),
  type: z.string(),
  narrative: z.string(),
  options: z.array(
    z.looseObject({
      label: z.string(),
      narrative: z.string(),
      outcomes: z.array(z.looseObject({ narrative: z.string().optional() })),
    }),
  ),
})
export type GameEvent = z.infer<typeof eventSchema>

export const baseSchema = z.looseObject({
  edition: z.string(),
  conditions: z.array(z.string()),
})

export const campaignSchema = z.looseObject({
  events: z.object({ city: z.array(z.string()), road: z.array(z.string()) }),
})

// ---------------------------------------------------------------- labels and overrides

/** Flat text table: dotted key → text, pt_BR with en as fallback. Keys mirror the markup, e.g. `data.monster.x`. */
export const labelsSchema = z.record(z.string(), z.string())
export type Labels = z.infer<typeof labelsSchema>

/** Hand-made corrections, applied on top of the import. Each one is explained in its commit. */
export const overridesSchema = z.object({
  labels: z.record(z.string(), z.string()).default({}),
})

/** What scripts/import-data.mjs writes to src/data/gh/, one file per key. */
export const gameDataSchema = z.object({
  classes: z.array(gameClassSchema),
  monsters: z.array(gameMonsterSchema),
  monsterDecks: z.array(monsterDeckSchema),
  scenarios: z.array(gameScenarioSchema),
  sections: z.array(gameSectionSchema),
  items: z.array(gameItemSchema),
  chests: z.array(gameChestSchema),
  personalQuests: z.array(personalQuestSchema),
  battleGoals: z.array(battleGoalSchema),
  events: z.array(eventSchema),
  labels: labelsSchema,
})
export type GameData = z.infer<typeof gameDataSchema>

/** The generated data plus what was typed in from the scenario book: the goals, by scenario (src/data/goals.json). */
export type BookData = GameData & { goals: Readonly<Record<string, string>> }
