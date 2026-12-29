/** What a chest gives, sorted by where it goes (docs/regras.md, "Baús"). Pure. */
export interface Reward {
  type: string
  value?: string | undefined
}

export interface ChestGains {
  gold: number
  xp: number
  /** Battle goal checkmarks. */
  checkmarks: number
  /** Item cards for whoever opened the chest. */
  items: string[]
  /** Item designs: every copy goes to the shop. */
  designs: string[]
  scenarios: string[]
}

/** A reward's IDs: "12+13" is two of them. */
export const rewardIds = (value: string | undefined): string[] => (value ?? '').split('+').filter(Boolean)

/** Damage and conditions only matter during the fight; random designs and scenarios are drawn at the table. */
export function chestGains(rewards: readonly Reward[]): ChestGains {
  const gains: ChestGains = { gold: 0, xp: 0, checkmarks: 0, items: [], designs: [], scenarios: [] }
  for (const { type, value } of rewards) {
    if (type === 'gold') gains.gold += Number(value ?? 0)
    else if (type === 'experience') gains.xp += Number(value ?? 0)
    else if (type === 'battleGoal') gains.checkmarks += Number(value ?? 0)
    else if (type === 'item') gains.items.push(...rewardIds(value))
    else if (type === 'itemDesign') gains.designs.push(...rewardIds(value))
    else if (type === 'scenario') gains.scenarios.push(...rewardIds(value))
  }
  return gains
}
