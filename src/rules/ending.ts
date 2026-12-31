/**
 * The end of a campaign scenario (docs/regras.md, "Fim do cenário"): from what each hero earned, the scenario's
 * rewards, the chests opened in the fight and the table's choices to what goes into the campaign. Pure.
 */
import { chestGains, type ChestGains, type Reward } from './chest-rewards.ts'
import { heroes as heroesOf, type CombatState } from './combat.ts'
import type { ScenarioSituation } from './scenario-availability.ts'
import type { HeroResult } from './scenario-end.ts'

/** What only the table knows. Stored with the fight, so closing the app loses nothing. Heroes by their key. */
export interface EndingChoices {
  /** Battle goal checkmarks. */
  marks: Record<string, number>
  /** Who takes each reward card, by the copy's key (`12#1`). */
  loot: Record<string, string>
  /** Who opened each chest, or NOBODY. */
  chests: Record<string, string>
  /** How the group's gold is split; absent while split evenly. */
  gold?: Record<string, number>
  /** The scenario chosen when the reward offers one of several. */
  location?: string
}

export const NO_CHOICES: EndingChoices = { marks: {}, loot: {}, chests: {} }
export const NOBODY = 'nobody'

/**
 * Whether an ending reaches the campaign as casual mode (rulebook, p. 34): XP, gold, battle goals and chests count, the
 * scenario's own rewards do not. A scenario already won is never played in campaign mode again; and a one-off fight only
 * counts as campaign mode if the campaign could have played it: on its list, with the requirements met.
 */
export function isCasual(oneOff: boolean, situation: ScenarioSituation | undefined): boolean {
  return situation === 'won' || (oneOff && situation !== 'open')
}

/**
 * A one-off fight as one campaign sees it: only its characters take part in the ending. A chest applied to someone else
 * in the fight goes to nobody, unless the table says otherwise.
 */
export function fightOf(fight: { state: CombatState; choices?: EndingChoices }, characterIds: ReadonlySet<string>): { state: CombatState; choices: EndingChoices } {
  const { state, choices = NO_CHOICES } = fight
  const others = new Set(heroesOf(state).filter((h) => h.characterId === undefined || !characterIds.has(h.characterId)).map((h) => h.key))
  const owners = Object.entries(state.chestOwners ?? {})
  const theirs = owners.filter(([, owner]) => others.has(owner)).map(([id]) => id)
  return {
    state: {
      ...state,
      figures: state.figures.filter((f) => !others.has(f.key)),
      appliedChests: state.appliedChests.filter((id) => !theirs.includes(id)),
      chestOwners: Object.fromEntries(owners.filter(([id]) => !theirs.includes(id))),
    },
    choices: { ...choices, chests: { ...Object.fromEntries(theirs.map((id) => [id, NOBODY])), ...choices.chests } },
  }
}

export interface EndingRewards {
  gold?: number | undefined
  experience?: number | undefined
  battleGoals?: number | undefined
  collectiveGold?: number | undefined
  reputation?: number | undefined
  prosperity?: number | undefined
  items?: readonly string[] | undefined
  itemDesigns?: readonly string[] | undefined
  chooseLocation?: readonly string[] | undefined
}

export interface EndingChest {
  id: string
  rewards: readonly Reward[]
  /** Already applied in the fight: its gold and XP are in the hero's tally. */
  applied: boolean
  /** Who it was applied to in the fight. */
  owner?: string | undefined
}

export interface EndingInput {
  victory: boolean
  heroes: readonly HeroResult[]
  /** Undefined on defeat, or when the scenario gives nothing. */
  rewards: EndingRewards | undefined
  chests: readonly EndingChest[]
  choices: EndingChoices
}

export interface Ending {
  heroes: { key: string; gains: ChestGains }[]
  chests: { id: string; owner: string | undefined; gains: ChestGains }[]
  designs: string[]
  scenarios: string[]
  reputation: number
  prosperity: number
  /** How many choices are still open. Applying waits for 0. */
  missing: number
}

/** One entry per copy: "12:2" is two copies of item 12. */
export function rewardCopies(refs: readonly string[] | undefined): { key: string; item: string }[] {
  return (refs ?? []).flatMap((ref) => {
    const [item = '', copies = '1'] = ref.split(':')
    return Array.from({ length: Math.max(1, Number(copies)) }, (_, i) => ({ key: `${item}#${i + 1}`, item }))
  })
}

/** The group's gold for each hero: as chosen, or evenly, the first ones taking what is left over. */
export function goldShares(total: number, heroKeys: readonly string[], chosen?: Record<string, number>): Record<string, number> {
  const each = heroKeys.length === 0 ? 0 : Math.floor(total / heroKeys.length)
  const left = total - each * heroKeys.length
  return Object.fromEntries(heroKeys.map((key, i) => [key, chosen ? (chosen[key] ?? 0) : each + (i < left ? 1 : 0)]))
}

/** Whether it matters who opened the chest: something in it goes to a person. */
export function chestNeedsOwner(chest: EndingChest): boolean {
  if (chest.applied && chest.owner !== undefined) return false
  const g = chestGains(chest.rewards)
  return g.items.length > 0 || g.checkmarks > 0 || (!chest.applied && (g.gold > 0 || g.xp > 0))
}

export function buildEnding({ victory, heroes, rewards: given, chests, choices }: EndingInput): Ending {
  const rewards = victory ? (given ?? {}) : {}
  const keys = heroes.map((h) => h.id)
  let missing = 0
  /** With a single hero there is nothing to choose. */
  const chosen = (key: string | undefined) => (key !== undefined && keys.includes(key) ? key : keys.length === 1 ? keys[0] : undefined)

  const total = rewards.collectiveGold ?? 0
  const shares = goldShares(total, keys, choices.gold)
  if (total > 0 && Object.values(shares).reduce((a, b) => a + b, 0) !== total) missing++

  const gains = new Map(
    heroes.map((h): [string, ChestGains] => [
      h.id,
      {
        gold: h.gold + (rewards.gold ?? 0) + (shares[h.id] ?? 0),
        xp: h.totalXp + (rewards.experience ?? 0),
        checkmarks: (victory ? (choices.marks[h.id] ?? 0) : 0) + (rewards.battleGoals ?? 0),
        items: [],
        designs: [],
        scenarios: [],
      },
    ]),
  )
  for (const { key, item } of rewardCopies(rewards.items)) {
    const owner = chosen(choices.loot[key])
    if (owner === undefined) missing++
    else gains.get(owner)?.items.push(item)
  }

  const openedChests = chests.map((chest) => {
    const inside = chestGains(chest.rewards)
    if (chest.applied && chest.owner !== undefined && gains.has(chest.owner)) {
      // The fight already gave its gold and XP: they move from the hero's tally to the chest, counted once.
      const hero = gains.get(chest.owner)!
      hero.gold = Math.max(0, hero.gold - inside.gold)
      hero.xp = Math.max(0, hero.xp - inside.xp)
      return { id: chest.id, owner: chest.owner, gains: inside }
    }
    const pick = choices.chests[chest.id]
    const owner = pick === NOBODY ? undefined : chosen(pick)
    if (chestNeedsOwner(chest) && owner === undefined && pick !== NOBODY) missing++
    return { id: chest.id, owner, gains: chest.applied ? { ...inside, gold: 0, xp: 0 } : inside }
  })

  const options = rewards.chooseLocation ?? []
  const location = choices.location !== undefined && options.includes(choices.location) ? choices.location : undefined
  if (options.length > 0 && location === undefined) missing++

  return {
    heroes: heroes.map((h) => ({ key: h.id, gains: gains.get(h.id)! })),
    chests: openedChests,
    designs: rewardCopies(rewards.itemDesigns).map((c) => c.item),
    scenarios: location === undefined ? [] : [location],
    reputation: rewards.reputation ?? 0,
    prosperity: rewards.prosperity ?? 0,
    missing,
  }
}
