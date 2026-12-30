/**
 * What the combat screens need from the game content, always through the reveal gate:
 * hero health, rooms with their monsters, monster stats.
 */
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useState } from 'react'
import { campaignDiscoveries } from '../../db/campaigns.ts'
import { openGate, type Discoveries, type Gate, type RevealKind, type RevealRef, type ScenarioView } from '../../reveal/index.ts'
import { isDefeated, type CombatState, type Figure, type MonsterFigure, type NewMonster } from '../../rules/combat.ts'
import { monsterStats, roomSpawns, type MonsterRank, type MonsterStats } from '../../rules/monsters.ts'
import { levelEffects } from '../../rules/scenario-level.ts'
import { CONDITION_LABELS, TERM_LABELS } from '../../content/glossary.ts'

const REVEAL_KINDS = new Set<string>(['scenario', 'chest', 'class', 'item', 'eventOutcome', 'envelope', 'achievement', 'personalQuest'])

/** A one-off fight: only what was discovered in it counts. */
export function runDiscoveries(reveals: CombatState['reveals']): Discoveries {
  return {
    reveals: reveals.filter((r): r is RevealRef => REVEAL_KINDS.has(r.kind)).map((r) => ({ kind: r.kind as RevealKind, id: r.id })),
    completedScenarios: [],
    prosperity: 1,
  }
}

/**
 * A campaign fight: what the campaign already discovered plus what was found during this fight. The fight's
 * finds reach the campaign only when the scenario ends and its rewards are applied.
 */
export function mergeDiscoveries(campaign: Discoveries | undefined, run: Discoveries): Discoveries {
  if (!campaign) return run
  return { ...campaign, reveals: [...campaign.reveals, ...run.reveals] }
}

/** The gate of a fight: its own finds, plus the campaign's when it belongs to one. Undefined while loading. */
export function useRunGate(run: { campaignId?: string; state: CombatState }): Gate | undefined {
  const campaign = useLiveQuery(async () => (run.campaignId ? campaignDiscoveries(run.campaignId) : null), [run.campaignId])
  const { reveals, scenarioId, outcome } = run.state
  const gate = useGate(
    useMemo(() => {
      const merged = mergeDiscoveries(campaign ?? undefined, runDiscoveries(reveals))
      // Marking the victory reveals the rewards, before they are applied to the campaign.
      if (!campaign || outcome !== 'victory' || merged.completedScenarios.includes(scenarioId)) return merged
      return { ...merged, completedScenarios: [...merged.completedScenarios, scenarioId] }
    }, [campaign, reveals, scenarioId, outcome]),
  )
  return campaign === undefined ? undefined : gate
}

/** The gate for these discoveries; undefined while the game data loads. */
export function useGate(discoveries: Discoveries): Gate | undefined {
  const key = JSON.stringify(discoveries)
  const [gate, setGate] = useState<{ key: string; gate: Gate }>()
  useEffect(() => {
    let current = true
    void openGate(JSON.parse(key) as Discoveries).then((g) => {
      if (current) setGate({ key, gate: g })
    })
    return () => {
      current = false
    }
  }, [key])
  return gate?.key === key ? gate.gate : undefined
}

export function heroMaxHp(gate: Gate, classId: string, level: number): number | undefined {
  const c = gate.class(classId)
  return c.locked ? undefined : c.content.stats.find((s) => s.level === level)?.health
}

export function monsterLabel(gate: Gate, monsterId: string): string {
  const m = gate.monster(monsterId)
  return m.locked ? `Monstro ${monsterId}` : m.content.label
}

export interface RoomInfo {
  /** `${place}:${roomNumber}`, as stored in the fight. */
  id: string
  roomNumber: number
  /** The section's name, for rooms that come from a section of the book. */
  section: string | undefined
  initial: boolean
  spawns: ReturnType<typeof roomSpawns>
  chests: number[]
}

/** Every room of the scenario and its sections, with the monsters for this many characters. */
export function scenarioRooms(scenario: ScenarioView, characterCount: number): RoomInfo[] {
  const fromPlace = (place: string, section: string | undefined, rooms: ScenarioView['rooms']) =>
    rooms.map((r) => ({
      id: `${place}:${r.roomNumber}`,
      roomNumber: r.roomNumber,
      section,
      initial: r.initial === true && section === undefined,
      spawns: roomSpawns(r.monster, characterCount),
      chests: (r.treasures ?? []).filter((t): t is number => typeof t === 'number'),
    }))
  return [
    ...fromPlace(scenario.id, undefined, scenario.rooms),
    ...scenario.sections.flatMap((s) => fromPlace(s.id, `Seção ${s.id}`, s.rooms)),
  ]
}

export interface MonsterContext {
  level: number
  solo: boolean
  characterCount: number
}

export function statsFor(gate: Gate, monsterId: string, rank: MonsterRank, ctx: MonsterContext): MonsterStats | undefined {
  const m = gate.monster(monsterId)
  if (m.locked) return undefined
  const level = levelEffects(ctx.level, ctx.solo).monsterLevel
  return monsterStats(m.content, level, rank, { C: ctx.characterCount, L: level })
}

/** A monster whose health formula the app does not understand: the table enters it. */
export interface UnknownHealth {
  monsterId: string
  rank: MonsterRank
  label: string
  formula: string
}

/** Monsters of a room ready to enter play, or the ones whose health must be asked first. */
export function roomMonsters(
  gate: Gate,
  room: RoomInfo,
  ctx: MonsterContext,
  enteredHealth: Record<string, number> = {},
): { monsters: NewMonster[]; unknown: UnknownHealth[] } {
  const monsters: NewMonster[] = []
  const unknown: UnknownHealth[] = []
  for (const spawn of room.spawns) {
    const gm = gate.monster(spawn.monsterId)
    const stats = statsFor(gate, spawn.monsterId, spawn.rank, ctx)
    const key = `${spawn.monsterId}:${spawn.rank}`
    const hp = stats?.health ?? enteredHealth[key]
    if (hp === undefined) {
      if (!unknown.some((u) => `${u.monsterId}:${u.rank}` === key)) {
        unknown.push({ monsterId: spawn.monsterId, rank: spawn.rank, label: monsterLabel(gate, spawn.monsterId), formula: String(stats?.healthFormula ?? '?') })
      }
      continue
    }
    monsters.push({
      monsterId: spawn.monsterId,
      rank: spawn.rank,
      adjustment: spawn.adjustment,
      maxHp: hp,
      standees: gm.locked ? 10 : (gm.content.count ?? 10),
    })
  }
  return { monsters, unknown }
}

const RANK_LABELS: Record<MonsterRank, string> = { normal: 'Normal', elite: 'Elite', boss: 'Chefe' }
export const rankLabel = (rank: MonsterRank) => RANK_LABELS[rank]

/** How a figure is called on screen and in the undo notice: "Bruto", "Guarda Bandido, elite 2". */
export function figureName(gate: Gate, figure: Figure): string {
  if (figure.kind === 'monster') return `${monsterLabel(gate, figure.monsterId)}, ${rankLabel(figure.rank).toLowerCase()} ${figure.standee}`
  return figure.name
}

/** What the table looks up most, once per rank still in play: "Elite: Ataque 3, Escudo 1". */
export function groupStats(gate: Gate, standees: readonly MonsterFigure[], ctx: MonsterContext): string[] {
  const inPlay = standees.filter((m) => !isDefeated(m))
  return [...new Set(inPlay.map((m) => m.rank))].flatMap((rank) => {
    const stats = inPlay[0] && statsFor(gate, inPlay[0].monsterId, rank, ctx)
    if (!stats) return []
    const defenses = (['shield', 'retaliate'] as const).flatMap((type) => {
      const value = stats.actions.find((a) => a.type === type)?.value
      return value === undefined ? [] : [`${TERM_LABELS[type]} ${value}`]
    })
    return [`${rankLabel(rank)}: ${[`Ataque ${stats.attack ?? stats.attackFormula ?? 0}`, ...defenses].join(', ')}`]
  })
}

/** Every stat, worded for the monster panel. */
export function statLines(stats: MonsterStats): string[] {
  const lines = [
    `Movimento ${stats.movement}`,
    `Ataque ${stats.attack ?? stats.attackFormula ?? 0}`,
    ...(stats.range > 0 ? [`Alcance ${stats.range}`] : []),
  ]
  for (const action of stats.actions) {
    const term = (TERM_LABELS as Record<string, string>)[action.type]
    if (term) lines.push(action.value !== undefined ? `${term} ${action.value}` : term)
    else if (action.type === 'condition' && action.value !== undefined) {
      const id = String(action.value)
      lines.push(`Ataques aplicam ${(CONDITION_LABELS as Record<string, string>)[id] ?? id}`)
    }
  }
  return lines
}
