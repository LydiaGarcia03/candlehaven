/**
 * City and road events (docs/regras.md, "Eventos"): which outcomes of the chosen option apply to this party, what the
 * table still has to decide, and what goes into the campaign. Pure: the card comes in from the reveal gate.
 */
import { clampReputation, minCheckmarks } from './campaign.ts'
import type { ChestGains } from './chest-rewards.ts'

export interface EventCondition {
  type: string
  values?: unknown[] | undefined
  /** What the condition also costs, when it applies. */
  effect?: EventEffect | undefined
}

export interface EventEffect {
  type: string
  values?: unknown[] | undefined
  condition?: EventCondition | undefined
}

export interface EventOutcome {
  effects: readonly EventEffect[]
  condition?: EventCondition | undefined
  returnToDeck: boolean
  removeFromDeck: boolean
}

export interface EventMember {
  id: string
  classId: string
  gold: number
  checkmarks: number
  items: readonly string[]
}

/** What only the table knows. Stored with the event, so closing the app loses nothing. Characters by ID. */
export interface EventChoices {
  /** Characters of the campaign who are not in the party now. */
  away: Record<string, boolean>
  /** How the group's loss is split; absent while the app's suggestion is good. */
  pay?: Record<string, number>
  /** How the group's gold is split; absent while split evenly. */
  gold?: Record<string, number>
  /** Who takes each item, by the copy's key (`12#1`). */
  loot: Record<string, string>
  /** Which of the alternatives of an effect, by the effect's key. */
  pick: Record<string, number>
  /** Who hands over the item the outcome asks for, or NO_ONE. */
  handOver?: string
}

export const NO_EVENT_CHOICES: EventChoices = { away: {}, loot: {}, pick: {} }
export const NO_ONE = 'nobody'

/** What waits for the next scenario. */
export interface NextEffects {
  conditions: string[]
  damage: number
  /** Cards each one starts with in the discard pile. */
  discard: number
  /** −1 cards for one of the party. */
  minus1: number
  /** Small items spent, by each one or by the group. */
  spendEach: number
  spendGroup: number
}

export const NO_NEXT: NextEffects = { conditions: [], damage: 0, discard: 0, minus1: 0, spendEach: 0, spendGroup: 0 }

export const hasNext = (n: NextEffects) => n.conditions.length > 0 || n.damage + n.discard + n.minus1 + n.spendEach + n.spendGroup > 0

/** What the table does by hand. */
export interface EventTable {
  /** Cards that enter the decks. */
  events: { type: string; card: string }[]
  randomDesigns: number
  /** Where this card goes. Undefined when the data does not say. */
  card?: 'return' | 'remove'
}

export interface EventPlan {
  characters: { characterId: string; loseGold: number; loseCheckmarks: number; handOver: string[]; gains: ChestGains }[]
  reputation: number
  prosperity: number
  /** `party:${id}` or `global:${id}`. */
  achievements: string[]
  designs: string[]
  scenarios: string[]
  next: NextEffects
  table: EventTable
  /** The outcomes that applied, by reading (the option chosen, then the one it sends to). */
  outcomes: number[][]
}

/** Gold to be split: how much, how much each one can take, and the split so far. */
export interface Split {
  total: number
  max: Record<string, number>
  shares: Record<string, number>
}

export interface EventResult {
  plan: EventPlan
  /** The effects that apply, in order, for the screen to list. */
  effects: EventEffect[]
  pay: Split | undefined
  gold: Split | undefined
  items: { key: string; item: string }[]
  /** Effects that give alternatives. */
  picks: { key: string; options: EventEffect[]; picked: number | undefined }[]
  /** An item the outcome asks for, and who has it. */
  handOver: { item: string; holders: string[]; chosen: string | undefined } | undefined
  /** The other option this one says to read. */
  reads: string | undefined
  /** How many choices are still open. Applying waits for 0. */
  missing: number
}

const num = (list: readonly unknown[] | undefined, index = 0) => Number(list?.[index] ?? 0)
const text = (list: readonly unknown[] | undefined, index = 0) => String(list?.[index] ?? '')
const sum = (shares: Record<string, number>) => Object.values(shares).reduce((a, b) => a + b, 0)

/** Splits evenly up to what each one can take; the first ones take what is left over. */
export function evenShares(total: number, max: Record<string, number>): Record<string, number> {
  const shares = Object.fromEntries(Object.keys(max).map((id) => [id, 0]))
  let left = total
  while (left > 0) {
    const open = Object.keys(max).filter((id) => (shares[id] ?? 0) < (max[id] ?? 0))
    if (open.length === 0) break
    const each = Math.max(1, Math.floor(left / open.length))
    for (const id of open) {
      const more = Math.min(each, left, (max[id] ?? 0) - (shares[id] ?? 0))
      shares[id] = (shares[id] ?? 0) + more
      left -= more
    }
  }
  return shares
}

function split(total: number, max: Record<string, number>, chosen: Record<string, number> | undefined): Split {
  const shares = chosen ? Object.fromEntries(Object.keys(max).map((id) => [id, Math.min(max[id] ?? 0, Math.max(0, chosen[id] ?? 0))])) : evenShares(total, max)
  return { total, max, shares }
}

/** What a collective payment costs this party, or undefined when the condition is not a payment they can make. */
function collectivePrice(condition: EventCondition, groupGold: number, reputation: number): number | undefined {
  if (condition.type === 'payCollectiveGoldConditional') {
    for (const option of (condition.values ?? []) as EventCondition[]) {
      const price = num(option.values)
      const limit = num(option.values, 1)
      const fits = option.type === 'payCollectiveGoldReputationGT' ? reputation > limit : option.type === 'payCollectiveGoldReputationLT' && reputation < limit
      if (fits) return groupGold >= price ? price : undefined
    }
    return undefined
  }
  const price = num(condition.values)
  return groupGold >= price ? price : undefined
}

/**
 * Reads the option from top to bottom. `readings` is the option chosen and, when it sends to the other one, that one.
 * Reputation is the one at the start of each outcome: an earlier outcome may have changed it.
 */
export function resolveEvent(readings: readonly (readonly EventOutcome[])[], party: readonly EventMember[], startReputation: number, choices: EventChoices): EventResult {
  const groupGold = party.reduce((total, m) => total + m.gold, 0)
  const effects: EventEffect[] = []
  const outcomes: number[][] = []
  const picks: EventResult['picks'] = []
  const cards = { return: false, remove: false }
  let reputation = startReputation
  let handOver: EventResult['handOver']
  let undecided = 0

  /** Whether a condition holds, and what paying it costs. Undefined: only the table can tell. */
  const check = (condition: EventCondition | undefined, noneBefore: boolean): { applies: boolean | undefined; cost?: EventEffect } => {
    if (!condition) return { applies: true }
    const extra = condition.effect ? { cost: condition.effect } : {}
    switch (condition.type) {
      case 'otherwise':
        return { applies: noneBefore }
      case 'character':
        return { applies: party.some((m) => (condition.values ?? []).includes(m.classId)), ...extra }
      case 'reputationGT':
        return { applies: reputation > num(condition.values), ...extra }
      case 'reputationLT':
        return { applies: reputation < num(condition.values), ...extra }
      case 'payGold': {
        const price = num(condition.values)
        return { applies: party.length > 0 && party.every((m) => m.gold >= price), cost: { type: 'loseGold', values: [price] } }
      }
      case 'payCollectiveGold':
      case 'payCollectiveGoldConditional': {
        const price = collectivePrice(condition, groupGold, reputation)
        return price === undefined ? { applies: false } : { applies: true, cost: { type: 'loseCollectiveGold', values: [price] } }
      }
      case 'payCollectiveItem': {
        const item = text(condition.values)
        const holders = party.filter((m) => m.items.includes(item)).map((m) => m.id)
        const chosen = choices.handOver !== undefined && (holders.includes(choices.handOver) || choices.handOver === NO_ONE) ? choices.handOver : undefined
        if (holders.length === 0) return { applies: false }
        handOver = { item, holders, chosen }
        return { applies: chosen === undefined ? undefined : chosen !== NO_ONE }
      }
      default:
        return { applies: false }
    }
  }

  readings.forEach((reading, r) => {
    const applied: number[] = []
    // "Caso contrário" looks at the outcomes with a condition: one that always applies does not rule it out.
    let noneBefore = true
    reading.forEach((outcome, o) => {
      const { applies, cost } = check(outcome.condition, noneBefore)
      if (applies === undefined) undecided++
      if (!applies) return
      if (outcome.condition) noneBefore = false
      applied.push(o)
      if (outcome.returnToDeck) cards.return = true
      if (outcome.removeFromDeck) cards.remove = true
      if (cost) effects.push(cost)
      const before = reputation
      const take = (effect: EventEffect) => {
        effects.push(effect)
        if (effect.type === 'reputation' || effect.type === 'reputationAdditional') reputation = clampReputation(reputation + num(effect.values))
        if (effect.type === 'loseReputation') reputation = clampReputation(reputation - num(effect.values))
      }
      outcome.effects.forEach((effect, e) => {
        // The conditions inside an outcome look at the reputation it started with.
        const now = reputation
        reputation = before
        const holds = check(effect.condition, false).applies
        reputation = now
        if (!holds) return
        if (effect.type !== 'choose') {
          take(effect)
          return
        }
        const key = `${r}-${o}-${e}`
        const options = (effect.values ?? []) as EventEffect[]
        const picked = choices.pick[key]
        picks.push({ key, options, picked: picked !== undefined && options[picked] ? picked : undefined })
        const chosen = picked === undefined ? undefined : options[picked]
        if (chosen) take(chosen)
        else undecided++
      })
    })
    outcomes.push(applied)
  })

  const total = (...types: string[]) => effects.reduce((n, f) => (types.includes(f.type) ? n + num(f.values) : n), 0)
  const valuesOf = (type: string) => effects.filter((f) => f.type === type).flatMap((f) => (f.values ?? []).map(String))

  // Losses first, each only what they have.
  const loseEach = total('loseGold')
  const left = Object.fromEntries(party.map((m) => [m.id, Math.max(0, m.gold - loseEach)]))
  const toPay = Math.min(total('loseCollectiveGold'), sum(left))
  const pay = toPay > 0 ? split(toPay, left, choices.pay) : undefined
  const toShare = total('collectiveGold', 'collectiveGoldAdditional')
  const gold = toShare > 0 && party.length > 0 ? split(toShare, Object.fromEntries(party.map((m) => [m.id, toShare])), choices.gold) : undefined
  let missing = undecided
  if (pay && sum(pay.shares) !== pay.total) missing++
  if (gold && sum(gold.shares) !== gold.total) missing++

  const items = effects
    .filter((f) => f.type === 'itemCollective')
    .flatMap((f) => Array.from({ length: Math.max(1, num(f.values, 1)) }, () => text(f.values)))
    .map((item, i, all) => ({ item, key: `${item}#${all.slice(0, i + 1).filter((x) => x === item).length}` }))
  const taken = new Map<string, string[]>()
  for (const { key, item } of items) {
    const chosen = choices.loot[key]
    const owner = party.some((m) => m.id === chosen) ? chosen : party.length === 1 ? party[0]?.id : undefined
    if (owner === undefined) missing++
    else taken.set(owner, [...(taken.get(owner) ?? []), item])
  }

  const checkmarks = total('battleGoal')
  const loseCheckmarks = total('loseBattleGoal')
  const plan: EventPlan = {
    characters: party.map((m) => ({
      characterId: m.id,
      loseGold: Math.min(m.gold, loseEach) + (pay?.shares[m.id] ?? 0),
      loseCheckmarks: Math.min(loseCheckmarks, m.checkmarks - minCheckmarks(m.checkmarks)),
      handOver: handOver?.chosen === m.id ? [handOver.item] : [],
      gains: {
        gold: total('gold', 'goldAdditional') + (gold?.shares[m.id] ?? 0),
        xp: total('experience'),
        checkmarks,
        items: taken.get(m.id) ?? [],
        designs: [],
        scenarios: [],
      },
    })),
    reputation: total('reputation', 'reputationAdditional') - total('loseReputation'),
    prosperity: total('prosperity') - total('loseProsperity'),
    achievements: [...valuesOf('partyAchievement').map((id) => `party:${id}`), ...valuesOf('globalAchievement').map((id) => `global:${id}`)],
    designs: valuesOf('itemDesign'),
    scenarios: valuesOf('unlockScenario'),
    next: {
      conditions: valuesOf('scenarioCondition'),
      damage: total('scenarioDamage'),
      discard: total('discard') + effects.filter((f) => f.type === 'discardOne').length,
      minus1: total('scenarioSingleMinus1'),
      spendEach: total('consumeItem'),
      spendGroup: total('consumeCollectiveItem'),
    },
    table: {
      events: effects.filter((f) => f.type === 'event').map((f) => ({ type: text(f.values), card: text(f.values, 1) })),
      randomDesigns: effects.filter((f) => f.type === 'randomItemDesign').length,
      ...(cards.remove ? { card: 'remove' as const } : cards.return ? { card: 'return' as const } : {}),
    },
    outcomes,
  }
  return { plan, effects, pay, gold, items, picks, handOver, reads: valuesOf('outcome')[0], missing }
}
