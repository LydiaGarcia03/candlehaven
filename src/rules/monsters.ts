import type { GameAction } from '../data/schema.ts'
import { evaluateFormula, type FormulaContext } from './formula.ts'

export type MonsterRank = 'normal' | 'elite' | 'boss'

/** The parts of a monster's data the rules need. */
export interface MonsterStatsSource {
  name: string
  count?: number
  stats?: readonly {
    level: number
    type?: string
    health: number | string
    attack?: number | string
    movement?: number
    range?: number
    actions?: readonly GameAction[]
  }[]
}

export interface MonsterStats {
  rank: MonsterRank
  /** Undefined when the formula is not understood: the screen asks for it. */
  health: number | undefined
  attack: number | undefined
  movement: number
  range: number
  /** Shield, retaliate, conditions on attack and other bonuses, as in the data. */
  actions: readonly GameAction[]
  /** The values as written in the data, for display when a formula was not understood. */
  healthFormula: number | string
  attackFormula: number | string | undefined
}

/**
 * Stats of a monster at a level. Normal monsters have rows without type, elites rows typed "elite";
 * bosses have a single row per level.
 */
export function monsterStats(
  monster: MonsterStatsSource,
  level: number,
  rank: MonsterRank,
  context: FormulaContext,
): MonsterStats | undefined {
  const rows = (monster.stats ?? []).filter((s) => s.level === level)
  const row = rank === 'elite' ? rows.find((s) => s.type === 'elite') : rows.find((s) => s.type !== 'elite')
  if (!row) return undefined
  return {
    rank,
    health: evaluateFormula(row.health, context),
    attack: evaluateFormula(row.attack ?? 0, context),
    movement: row.movement ?? 0,
    range: row.range ?? 0,
    actions: row.actions ?? [],
    healthFormula: row.health,
    attackFormula: row.attack,
  }
}

/** A monster entry of a room in the scenario book. */
export interface RoomMonsterSource {
  name: string
  type?: string
  player2?: string
  player3?: string
  player4?: string
}

export interface RoomSpawn {
  /** Monster ID: the name without the adjustment after a colon. */
  monsterId: string
  /** What came after the colon, e.g. "+1"; empty when none. */
  adjustment: string
  rank: MonsterRank
}

const RANKS = new Set<string>(['normal', 'elite', 'boss'])

/**
 * The monsters a room puts in play for this many characters (2 to 4; fewer counts as 2).
 * `type` applies to every party size; otherwise the `playerN` column decides, and no value means none.
 */
export function roomSpawns(monsters: readonly RoomMonsterSource[] | undefined, characterCount: number): RoomSpawn[] {
  const column = `player${Math.min(4, Math.max(2, characterCount))}` as 'player2' | 'player3' | 'player4'
  return (monsters ?? []).flatMap((m) => {
    const rank = m.type ?? m[column]
    if (!rank || !RANKS.has(rank)) return []
    const [monsterId = '', ...rest] = m.name.split(':')
    return [{ monsterId, adjustment: rest.join(':'), rank: rank as MonsterRank }]
  })
}

/** What can summon in a monster's data: its ability cards and, for a boss, its special actions. */
export interface SummonerSource {
  baseStat?: { special?: unknown } | undefined
  abilityDeck?: { abilities: readonly { actions: readonly GameAction[] }[] } | undefined
}

/** A monster entry of a summon action. `health` "H": the health the summoner has at that moment. */
type SummonedSource = RoomMonsterSource & { health?: number | string }

function summonedEntries({ baseStat, abilityDeck }: SummonerSource): SummonedSource[] {
  const inActions = (actions: readonly GameAction[]): SummonedSource[] =>
    actions.flatMap((a) => [
      ...(a.type === 'summon' && Array.isArray(a.valueObject) ? (a.valueObject as { monster?: SummonedSource }[]).flatMap((v) => (v.monster ? [v.monster] : [])) : []),
      ...inActions(a.subActions ?? []),
    ])
  const special = Array.isArray(baseStat?.special) ? (baseStat.special as GameAction[][]) : []
  return [...special, ...(abilityDeck?.abilities ?? []).map((card) => card.actions)].flatMap(inActions)
}

/** The IDs of every monster this one can summon, for any number of characters. */
export const summonedIds = (summoner: SummonerSource): string[] => [...new Set(summonedEntries(summoner).map((m) => m.name.split(':')[0] ?? ''))]

export interface MonsterSummon {
  monsterId: string
  /** Normal or elite, as the card says. The table can choose the other. */
  rank: MonsterRank
  /** It enters with the health its summoner has at that moment, up to its own maximum. */
  sharesHealth: boolean
}

/** What a monster can summon with this many characters, once per type. Empty for the ones that do not summon. */
export function monsterSummons(summoner: SummonerSource, characterCount: number): MonsterSummon[] {
  const found = new Map<string, MonsterSummon>()
  for (const entry of summonedEntries(summoner)) {
    const [spawn] = roomSpawns([entry], characterCount)
    if (spawn && !found.has(spawn.monsterId)) found.set(spawn.monsterId, { monsterId: spawn.monsterId, rank: spawn.rank, sharesHealth: entry.health === 'H' })
  }
  return [...found.values()]
}

/**
 * Standee numbers for new monsters of one type: the lowest numbers not in use, up to the number of standees
 * in the box (`count`). Returns fewer numbers than asked when the standees run out. The table can change
 * any number afterwards to match the standee actually drawn.
 */
export function nextStandees(inUse: readonly number[], howMany: number, standees = 10): number[] {
  const taken = new Set(inUse)
  const numbers: number[] = []
  for (let n = 1; n <= standees && numbers.length < howMany; n++) if (!taken.has(n)) numbers.push(n)
  return numbers
}
