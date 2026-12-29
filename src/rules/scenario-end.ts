import { levelEffects } from './scenario-level.ts'

/**
 * End of the scenario (docs/regras.md, "Fim do cenário"): XP and gold earned stay even in defeat;
 * bonus XP only on victory. Coins become gold by the scenario level; coins not picked up are lost.
 */
export interface HeroTally {
  id: string
  xp: number
  coins: number
  /** Gold from chests, besides the coins. */
  gold?: number
}

export interface HeroResult {
  id: string
  xp: number
  bonusXp: number
  totalXp: number
  coins: number
  /** Coins converted to gold. */
  coinGold: number
  /** Coin gold plus chest gold. */
  gold: number
}

export function scenarioResults(heroes: readonly HeroTally[], level: number, victory: boolean): HeroResult[] {
  const effects = levelEffects(level)
  return heroes.map((hero) => {
    const bonusXp = victory ? effects.bonusXp : 0
    return {
      id: hero.id,
      xp: hero.xp,
      bonusXp,
      totalXp: hero.xp + bonusXp,
      coins: hero.coins,
      coinGold: hero.coins * effects.goldPerCoin,
      gold: hero.coins * effects.goldPerCoin + (hero.gold ?? 0),
    }
  })
}
