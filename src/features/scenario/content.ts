/**
 * What the combat screens need from the game content, always through the reveal gate:
 * hero health, rooms with their monsters, monster stats.
 */
import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useMemo, useState } from 'react'
import { campaignDiscoveries } from '../../db/campaigns.ts'
import { openGate, type Discoveries, type Gate, type RevealKind, type RevealRef, type ScenarioView } from '../../reveal/index.ts'
import { isDefeated, type CombatState, type Figure, type MonsterFigure, type NewMonster, type ScenarioGoal } from '../../rules/combat.ts'
import { monsterStats, monsterSummons, roomSpawns, type MonsterRank, type MonsterStats, type MonsterSummon } from '../../rules/monsters.ts'
import { levelEffects } from '../../rules/scenario-level.ts'
import { CONDITION_LABELS, MONSTER_EFFECT_LABELS, TERM_LABELS, type ConditionId } from '../../content/glossary.ts'
import type { GameAction } from '../../data/schema.ts'
import { renderMarkup } from '../../ui/markup.ts'
import type { StatId } from '../../ui/stat-symbols.ts'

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
  /** The rooms its doors lead to. */
  leadsTo: number[]
  /** The letter or number the scenario book prints on its door, when it has one. */
  mark: string | undefined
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
      leadsTo: r.rooms ?? [],
      mark: r.marker === undefined ? undefined : String(r.marker),
      spawns: roomSpawns(r.monster, characterCount),
      chests: (r.treasures ?? []).filter((t): t is number => typeof t === 'number'),
    }))
  return [
    ...fromPlace(scenario.id, undefined, scenario.rooms),
    ...scenario.sections.flatMap((s) => fromPlace(s.id, `Seção ${s.id}`, s.rooms)),
  ]
}

/** What the rules need to tell whether the goal was met. */
export function scenarioGoal(gate: Gate, scenarioId: string, characterCount: number): ScenarioGoal {
  const scenario = gate.scenario(scenarioId)
  if (scenario.locked) return { text: undefined, rooms: [] }
  const rooms = scenarioRooms(scenario.content, characterCount)
  return { text: scenario.content.goal, rooms: rooms.map((r) => ({ id: r.id, boss: r.spawns.some((s) => s.rank === 'boss') })) }
}

export interface MonsterContext {
  level: number
  solo: boolean
  characterCount: number
}

/** A monster's stats plus what is the same at every level. */
export interface MonsterDetails extends MonsterStats {
  flying: boolean
  texts: Record<string, string>
}

export function statsFor(gate: Gate, monsterId: string, rank: MonsterRank, ctx: MonsterContext): MonsterDetails | undefined {
  const m = gate.monster(monsterId)
  if (m.locked) return undefined
  const level = levelEffects(ctx.level, ctx.solo).monsterLevel
  const stats = monsterStats(m.content, level, rank, { C: ctx.characterCount, L: level })
  return stats && { ...stats, flying: m.content.flying === true, texts: m.content.texts }
}

/** The standees the box has of this monster. */
export function standeesInBox(gate: Gate, monsterId: string): number {
  const m = gate.monster(monsterId)
  return m.locked ? 10 : (m.content.count ?? 10)
}

/** What this monster can summon, the most likely first. Empty for most of them. */
export function summonsBy(gate: Gate, monsterId: string, ctx: MonsterContext): MonsterSummon[] {
  const m = gate.monster(monsterId)
  return m.locked ? [] : monsterSummons(m.content, ctx.characterCount)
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
      standees: standeesInBox(gate, spawn.monsterId),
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

/** One number of a monster, with the game's symbol. `range`: how far Retaliar reaches, when not only adjacent. */
export interface StatValue {
  id: StatId
  label: string
  value: number | string
  range?: number
}

/** What the table looks up most, once per rank still in play: Ataque, Escudo and Retaliar. */
export function groupStats(gate: Gate, standees: readonly MonsterFigure[], ctx: MonsterContext): { rank: MonsterRank; values: StatValue[] }[] {
  const inPlay = standees.filter((m) => !isDefeated(m))
  return [...new Set(inPlay.map((m) => m.rank))].flatMap((rank) => {
    const stats = inPlay[0] && statsFor(gate, inPlay[0].monsterId, rank, ctx)
    return stats ? [{ rank, values: statValues(stats).filter((v) => ['attack', 'shield', 'retaliate'].includes(v.id)) }] : []
  })
}

/** Every stat with a number, in the order of the monster panel. Unknown attack formulas show as written in the data. */
export function statValues(stats: MonsterStats): StatValue[] {
  const fromActions = (id: 'target' | 'shield' | 'retaliate' | 'pierce', label: string): StatValue[] => {
    const value = stats.actions.find((a) => a.type === id)?.value
    return value === undefined ? [] : [{ id, label, value: String(value) }]
  }
  const range = retaliateRange(stats)
  return [
    { id: 'movement', label: 'Movimento', value: stats.movement },
    { id: 'attack', label: 'Ataque', value: stats.attack ?? stats.attackFormula ?? 0 },
    ...(stats.range > 0 ? [{ id: 'range' as const, label: 'Alcance', value: stats.range }] : []),
    ...fromActions('target', 'Alvos'),
    ...fromActions('shield', TERM_LABELS.shield),
    ...fromActions('retaliate', TERM_LABELS.retaliate).map((v) => (range === undefined ? v : { ...v, range })),
    ...fromActions('pierce', TERM_LABELS.pierce),
  ]
}

/** How far Retaliar reaches, when the card gives it a range: inside the action in the data, or right after it. */
export function retaliateRange(stats: MonsterStats): number | undefined {
  const at = stats.actions.findIndex((a) => a.type === 'retaliate')
  if (at < 0) return undefined
  const next = stats.actions[at + 1]
  const range = stats.actions[at]?.subActions?.find((a) => a.type === 'range') ?? (next?.type === 'range' ? next : undefined)
  return range?.value === undefined ? undefined : Number(range.value)
}

const conditionsIn = (actions: readonly GameAction[]): ConditionId[] =>
  actions.flatMap((a) => (a.type === 'condition' && String(a.value) in CONDITION_LABELS ? [String(a.value) as ConditionId] : []))

/** The conditions every attack of this monster applies. */
export const attackConditions = (stats: MonsterStats): ConditionId[] => conditionsIn(stats.actions)

/** Effects written out on the stat card, with the conditions they name. */
export function writtenEffects({ actions, texts }: MonsterDetails): { text: string; conditions: ConditionId[] }[] {
  return actions
    .filter((a) => a.type === 'custom')
    .map((a) => {
      const value = String(a.value)
      const known = MONSTER_EFFECT_LABELS[/^%game\.custom\.(\w+)%$/.exec(value)?.[1] ?? '']
      return { text: known ?? renderMarkup(value, { resolveData: (key) => texts[key] }), conditions: conditionsIn(a.subActions ?? []) }
    })
    .filter((e) => e.text !== '')
}
