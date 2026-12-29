/** Scenario level and the table that depends on it (docs/regras.md, "Nível do cenário"). */

export const DIFFICULTIES = ['easy', 'normal', 'hard', 'veryHard'] as const
export type Difficulty = (typeof DIFFICULTIES)[number]

const DIFFICULTY_ADJUSTMENT: Record<Difficulty, number> = { easy: -1, normal: 0, hard: 1, veryHard: 2 }

export const MIN_LEVEL = 0
export const MAX_LEVEL = 7

const clampLevel = (level: number) => Math.min(MAX_LEVEL, Math.max(MIN_LEVEL, level))

/** Average of the character levels ÷ 2, rounded up, plus the difficulty. Between 0 and 7. */
export function recommendedLevel(characterLevels: readonly number[], difficulty: Difficulty = 'normal'): number {
  if (characterLevels.length === 0) return clampLevel(DIFFICULTY_ADJUSTMENT[difficulty])
  const average = characterLevels.reduce((sum, level) => sum + level, 0) / characterLevels.length
  return clampLevel(Math.ceil(average / 2) + DIFFICULTY_ADJUSTMENT[difficulty])
}

export interface LevelEffects {
  /** The scenario level: gold per coin and bonus XP. */
  level: number
  /** Level of the monsters: +1 when playing solo. */
  monsterLevel: number
  goldPerCoin: number
  /** Trap damage: uses the solo +1 too. */
  trapDamage: number
  /** Hazardous terrain: half the trap damage, rounded down. */
  hazardDamage: number
  bonusXp: number
}

const GOLD_PER_COIN = [2, 2, 3, 3, 4, 4, 5, 6] as const
const TRAP_DAMAGE = [2, 3, 4, 5, 6, 7, 8, 9] as const
const BONUS_XP = [4, 6, 8, 10, 12, 14, 16, 18] as const

const at = (table: readonly number[], level: number) => table[clampLevel(level)] as number

/** Everything the scenario level decides. Solo: +1 only on monster level and trap damage. */
export function levelEffects(level: number, solo = false): LevelEffects {
  const scenario = clampLevel(level)
  const hard = clampLevel(scenario + (solo ? 1 : 0))
  const trapDamage = at(TRAP_DAMAGE, hard)
  return {
    level: scenario,
    monsterLevel: hard,
    goldPerCoin: at(GOLD_PER_COIN, scenario),
    trapDamage,
    hazardDamage: Math.floor(trapDamage / 2),
    bonusXp: at(BONUS_XP, scenario),
  }
}
