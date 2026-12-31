/**
 * "Acabou de acontecer": what changed between two states of a fight, for whoever follows it from another phone.
 * Only IDs, numbers and names the table typed; the words come later, through the reveal gate. Pure.
 */
import type { ConditionId } from '../content/glossary.ts'
import { ELEMENTS, type ElementId } from './elements.ts'
import { heroes, isDefeated, type CombatState, type Figure } from './combat.ts'
import type { MonsterRank } from './monsters.ts'

export type Who = { kind: 'named'; name: string } | { kind: 'monster'; monsterId: string; rank: MonsterRank; standee: number }

export type Happening =
  | { type: 'started'; scenarioId: string }
  | { type: 'round'; round: number }
  | { type: 'room'; room: string }
  | { type: 'chest'; id: string }
  | { type: 'damage' | 'heal' | 'xp' | 'coins'; who: Who; amount: number }
  | { type: 'defeated' | 'exhausted'; who: Who }
  | { type: 'condition'; who: Who; condition: ConditionId }
  | { type: 'summoned'; name: string; by: string }
  | { type: 'arrived'; who: Who }
  | { type: 'element'; element: ElementId }
  | { type: 'ended'; outcome: 'victory' | 'defeat' }

const whoIs = (f: Figure): Who => (f.kind === 'monster' ? { kind: 'monster', monsterId: f.monsterId, rank: f.rank, standee: f.standee } : { kind: 'named', name: f.name })

/** Without `before`, the fight is new here. What the board already shows by itself (turns, conditions over) is left out. */
export function happenings(before: CombatState | undefined, after: CombatState): Happening[] {
  if (!before) return after.round === 1 && after.phase === 'initiative' ? [{ type: 'started', scenarioId: after.scenarioId }] : []
  const list: Happening[] = []

  const was = new Map(before.figures.map((f) => [f.key, f]))
  const is = new Map(after.figures.map((f) => [f.key, f]))
  for (const [key, f] of was) if (f.kind !== 'hero' && f.hp > 0 && !is.has(key)) list.push({ type: 'defeated', who: whoIs(f) })
  for (const [key, f] of is) {
    const old = was.get(key)
    if (!old) {
      if (f.kind === 'summon') list.push({ type: 'summoned', name: f.name, by: heroes(after).find((h) => h.key === f.summonerKey)?.name ?? '' })
      // The monsters of a room are told by its door.
      if (f.kind === 'monster' && f.summonedRound !== undefined) list.push({ type: 'arrived', who: whoIs(f) })
      continue
    }
    const who = whoIs(f)
    // A defeated monster is told now, and not again when it leaves at the end of the turn.
    if (isDefeated(f)) {
      if (old.hp > 0) list.push({ type: 'defeated', who })
      continue
    }
    if (f.hp !== old.hp) list.push({ type: f.hp < old.hp ? 'damage' : 'heal', who, amount: Math.abs(f.hp - old.hp) })
    for (const c of f.conditions) if (!old.conditions.some((o) => o.id === c.id)) list.push({ type: 'condition', who, condition: c.id })
    if (f.kind !== 'hero' || old.kind !== 'hero') continue
    if (f.xp > old.xp) list.push({ type: 'xp', who, amount: f.xp - old.xp })
    if (f.coins > old.coins) list.push({ type: 'coins', who, amount: f.coins - old.coins })
    if (f.exhausted && !old.exhausted) list.push({ type: 'exhausted', who })
  }
  for (const element of ELEMENTS) if (after.elements[element] === 'strong' && before.elements[element] !== 'strong') list.push({ type: 'element', element })
  for (const room of after.openedRooms) if (!before.openedRooms.includes(room)) list.push({ type: 'room', room })
  const isChest = (s: CombatState, id: string) => s.reveals.some((r) => r.kind === 'chest' && r.id === id)
  for (const r of after.reveals) if (r.kind === 'chest' && !isChest(before, r.id)) list.push({ type: 'chest', id: r.id })
  // The round is announced when its turns begin, not while the cards are still being chosen.
  if (after.phase === 'turns' && (before.phase !== 'turns' || before.round !== after.round)) list.push({ type: 'round', round: after.round })
  if (after.outcome && !before.outcome) list.push({ type: 'ended', outcome: after.outcome })
  return list
}
