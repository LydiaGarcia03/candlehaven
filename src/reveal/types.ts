import type {
  ChestReward,
  ClassSource,
  GameAction,
  GameBattleGoal,
  GameItem,
  GameMonster,
  GameScenario,
  GameSection,
  MonsterDeck,
} from '../data/schema.ts'
import type { EventCondition, EventEffect } from '../rules/events.ts'

/** What can be revealed at the table. Stored in the campaign (or in a one-off run) as { kind, id }. */
export type RevealKind =
  | 'scenario' // unlocked by another scenario, a chest, an event or by number
  | 'chest' // "Abrimos este baú"
  | 'class' // "Abrimos a caixa"
  | 'item' // item design, chest or reward
  | 'eventOutcome' // the option chosen on an event card: `${type}-${cardId}-${option}`
  | 'envelope'
  | 'achievement' // `global:${id}` or `party:${id}`
  | 'personalQuest' // the quest was fulfilled: what it unlocks is shown

export interface RevealRef {
  kind: RevealKind
  id: string
}

/** Everything the gate needs to know about a campaign (or a one-off run). */
export interface Discoveries {
  reveals: readonly RevealRef[]
  /** IDs of scenarios won, oldest first. Their rewards and what they unlock are revealed automatically. */
  completedScenarios: readonly string[]
  /** Prosperity level: items up to it are in the shop. */
  prosperity: number
}

export const NO_DISCOVERIES: Discoveries = { reveals: [], completedScenarios: [], prosperity: 1 }

/** What the gate returns for anything not discovered yet: the ID and nothing else. */
export interface Locked {
  locked: true
  id: string
}

export interface Unlocked<T> {
  locked: false
  id: string
  content: T
}

export type Revealed<T> = Locked | Unlocked<T>

// ---------------------------------------------------------------- views returned when unlocked

export interface ScenarioView {
  id: string
  name: string
  /** What the scenario book asks for to win. Undefined for a page missing from the book we have. */
  goal: string | undefined
  rooms: NonNullable<GameScenario['rooms']>
  sections: SectionView[]
  /** Monster IDs in the scenario and its sections. */
  monsters: string[]
  allies: string[]
  objectives: NonNullable<GameScenario['objectives']>
  rules: NonNullable<GameScenario['rules']>
  /** Special rules written out, in order. */
  ruleTexts: string[]
  requirements: NonNullable<GameScenario['requirements']>
  /** Chest numbers placed in the rooms. Their content is locked until opened. */
  chests: number[]
  hasRewards: boolean
}

export interface SectionView {
  id: string
  name: string
  rooms: NonNullable<GameSection['rooms']>
  monsters: string[]
  rules: NonNullable<GameSection['rules']>
}

export interface ScenarioRewardsView {
  id: string
  rewards: NonNullable<GameScenario['rewards']>
  /** The cards of the reward items and designs. */
  items: ItemView[]
  /** The reward written out, when the data has no field for it. */
  text: string | undefined
  /** The class unlocked, by name. */
  className: string | undefined
  /** Scenarios unlocked by the victory. */
  unlocks: string[]
  links: string[]
  blocks: string[]
  /** Names of the achievements in the rewards, by `global:${id}` or `party:${id}`. */
  achievementNames: Record<string, string>
}

export interface MonsterView extends GameMonster {
  label: string
  /** The monster ability cards (the `deck` field is only the deck's name). */
  abilityDeck: MonsterDeck | undefined
  /** Texts of the effects written out among its stats, by the label key they name. */
  texts: Record<string, string>
}

export interface AbilityCardView {
  name: string
  label: string
  cardId: number
  level: number | string
  initiative: number
  actions: GameAction[]
  bottomActions: GameAction[]
  lost?: boolean
  bottomLost?: boolean
  /** Texts written out on this card and the name of its summon, by the label key its actions name. */
  texts: Record<string, string>
}

export interface ClassView extends ClassSource {
  label: string
  /** Texts of the custom perks, by the label key their markup names. */
  perkLabels: Record<string, string>
  abilities: AbilityCardView[]
}

export interface ItemView extends GameItem {
  label: string
  /** Card texts, in order, for effects written out instead of as actions. */
  texts: string[]
}

export interface ChestView {
  id: number
  rewards: ChestReward[]
  /** The cards of the items and designs inside. Seen with the chest; they reach the shop only once applied. */
  items: ItemView[]
  /** Text of a custom reward, when there is one. */
  text: string | undefined
}

export interface EventOutcomeView {
  narrative: string
  effects: EventEffect[]
  condition: EventCondition | undefined
  /** What happens to the card after this outcome, printed on the outcome or on the whole option. */
  returnToDeck: boolean
  removeFromDeck: boolean
  /** The cards of the items named here. They reach the shop only once applied. */
  items: ItemView[]
  /** Names of the achievements named here, by `global:${id}` or `party:${id}`. */
  achievementNames: Record<string, string>
}

export interface EventView {
  id: string
  type: string
  cardId: string
  narrative: string
  options: {
    label: string
    narrative: string
    /** Locked until the option is chosen at the table. ID: `${type}-${cardId}-${label}`. */
    outcome: Revealed<EventOutcomeView[]>
  }[]
}

export interface PersonalQuestView {
  id: string
  name: string
  requirements: { text: string; counter: number }[]
  /** What fulfilling the quest unlocks: locked until it is fulfilled. */
  unlocks: Revealed<{ classId: string | undefined; envelope: string | undefined }>
}

export interface AchievementView {
  id: string
  kind: 'global' | 'party'
  name: string
}

export interface EnvelopeView {
  id: string
}

export interface BattleGoalView extends GameBattleGoal {
  label: string
  text: string
}
