/**
 * Turn order of a round (docs/regras.md, "Rodada" and "Invocações").
 * Lower initiative first. Tie hero × monster: hero first. Tie between heroes: the second card decides,
 * then the table. Tie between monster types: the table decides. The table's choice is `tieBreak`.
 */
export const LONG_REST_INITIATIVE = 99

export interface HeroTurn {
  kind: 'hero'
  id: string
  initiative: number
  /** Initiative of the second card played. Undefined for a long rest. */
  secondInitiative?: number
  /** Summons act right before their summoner, in the order they were summoned. */
  summonIds?: readonly string[]
  /** Order chosen by the table when everything else ties (lower first). */
  tieBreak?: number
}

export interface MonsterTurn {
  kind: 'monster'
  /** Monster type: all standees of a type act together. */
  id: string
  initiative: number
  tieBreak?: number
}

export type Turn = HeroTurn | MonsterTurn

export function compareTurns(a: Turn, b: Turn): number {
  if (a.initiative !== b.initiative) return a.initiative - b.initiative
  if (a.kind !== b.kind) return a.kind === 'hero' ? -1 : 1
  if (a.kind === 'hero' && b.kind === 'hero') {
    const second = (a.secondInitiative ?? LONG_REST_INITIATIVE) - (b.secondInitiative ?? LONG_REST_INITIATIVE)
    if (second !== 0) return second
  }
  return (a.tieBreak ?? 0) - (b.tieBreak ?? 0)
}

export function turnOrder<T extends Turn>(turns: readonly T[]): T[] {
  return [...turns].sort(compareTurns)
}

export interface Standee {
  /** The number on the standee. */
  standee: number
  rank: 'normal' | 'elite' | 'boss'
}

/** Within a monster type: elites first, then normals, each in standee number order. Bosses act as one. */
export function standeeOrder<T extends Standee>(standees: readonly T[]): T[] {
  const rankOrder = { boss: 0, elite: 1, normal: 2 } as const
  return [...standees].sort((a, b) => rankOrder[a.rank] - rankOrder[b.rank] || a.standee - b.standee)
}
