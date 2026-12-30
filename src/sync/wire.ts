/**
 * The shape a record has outside this device. Lists where order means nothing become maps, so two people adding to
 * the same list do not erase each other. Only progress and IDs: never game content. Pure, no Firebase.
 *
 * Never leaves the device: the personal quest, and which quests were fulfilled. A retirement says only what it opened.
 */
import type { CampaignRow, CharacterRow, RevealRow, RunRow, ScenarioProgressRow } from '../db/database.ts'
import type { CombatState, Figure, RevealRefState } from '../rules/combat.ts'
import { clamp, isObject, type Bounds, type CounterBounds, type Json, type JsonObject } from './diff.ts'

export type EntityType = 'campaign' | 'character' | 'reveal' | 'progress' | 'run'

export interface EntityRows {
  campaign: CampaignRow
  character: CharacterRow
  reveal: RevealRow
  progress: ScenarioProgressRow
  run: RunRow
}

export const entityId = {
  campaign: 'campaign',
  character: (id: string) => `character_${id}`,
  reveal: (syncId: string) => `reveal_${syncId}`,
  progress: (scenarioId: string) => `progress_${scenarioId}`,
  run: (id: string) => `run_${id}`,
}

// ------------------------------------------------------------------ counters

const ANY = Number.MAX_SAFE_INTEGER
const COUNTERS: Partial<Record<EntityType, Record<string, Bounds>>> = {
  campaign: { reputation: { min: -20, max: 20 }, prosperityMarks: { min: 0, max: ANY }, donations: { min: 0, max: ANY } },
  character: { xp: { min: 0, max: ANY }, gold: { min: 0, max: ANY }, checkmarks: { min: 0, max: ANY } },
}
const TALLIES = ['xp', 'coins', 'gold']

export const countersOf =
  (type: EntityType): CounterBounds =>
  (path, parent) => {
    const field = path.at(-1) ?? ''
    if (type !== 'run') return path.length === 1 ? COUNTERS[type]?.[field] : undefined
    if (path.length !== 4 || path[0] !== 'state' || path[1] !== 'figures') return undefined
    if (field === 'hp') return { min: 0, max: typeof parent.maxHp === 'number' ? parent.maxHp : ANY }
    return TALLIES.includes(field) ? { min: 0, max: ANY } : undefined
  }

function withinBounds(data: JsonObject, bounds: CounterBounds, path: readonly string[] = []): JsonObject {
  return Object.fromEntries(
    Object.entries(data).map(([key, value]): [string, Json] => {
      const here = [...path, key]
      if (isObject(value)) return [key, withinBounds(value, bounds, here)]
      const limits = typeof value === 'number' ? bounds(here, data) : undefined
      return [key, limits && typeof value === 'number' ? clamp(value, limits) : value]
    }),
  )
}

// ------------------------------------------------------------------ lists as maps

const natural = (a: string, b: string) => a.localeCompare(b, 'en', { numeric: true })
const setToMap = (ids: readonly string[]) => Object.fromEntries(ids.map((id) => [id, true]))
const mapToSet = (map: Json | undefined) => (isObject(map) ? Object.keys(map).filter((k) => map[k] === true).sort(natural) : [])
const valuesOf = (map: Json | undefined) => (isObject(map) ? Object.keys(map).sort(natural).flatMap((k) => (isObject(map[k]) ? [map[k]] : [])) : [])

/** Plain JSON: drops undefined, which Firestore refuses. */
const plain = (value: unknown) => JSON.parse(JSON.stringify(value)) as JsonObject

const SETS = ['items', 'cards', 'equipped', 'hand'] as const

function encodeState(state: CombatState): unknown {
  return {
    ...state,
    acted: setToMap(state.acted),
    openedRooms: setToMap(state.openedRooms),
    appliedChests: setToMap(state.appliedChests),
    reveals: Object.fromEntries(state.reveals.map((r) => [`${r.kind}:${r.id}`, r])),
    figures: Object.fromEntries(state.figures.map((f) => [f.key, { ...f, conditions: Object.fromEntries(f.conditions.map((c) => [c.id, c])) }])),
  }
}

const KIND_ORDER = ['hero', 'monster', 'summon']

function decodeState(state: JsonObject): CombatState {
  const figures = valuesOf(state.figures)
    // A hit on a monster someone else had just removed leaves a piece of it behind: not a figure.
    .filter((f) => typeof f.key === 'string' && typeof f.kind === 'string' && typeof f.maxHp === 'number')
    .map((f) => ({ ...f, conditions: valuesOf(f.conditions).filter((c) => typeof c.id === 'string') }) as unknown as Figure)
    .sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind))
  return {
    ...(state as unknown as CombatState),
    acted: mapToSet(state.acted),
    openedRooms: mapToSet(state.openedRooms),
    appliedChests: mapToSet(state.appliedChests),
    reveals: valuesOf(state.reveals) as unknown as RevealRefState[],
    figures,
  }
}

// ------------------------------------------------------------------ rows

/** The record to share, or undefined when it stays on this device. */
export function encode<T extends EntityType>(type: T, row: EntityRows[T]): JsonObject | undefined {
  switch (type) {
    case 'campaign': {
      const { id: _id, updatedAt: _at, ...data } = row as CampaignRow
      return plain(data)
    }
    case 'character': {
      const { campaignId: _campaign, updatedAt: _at, personalQuest: _secret, perks, ...rest } = row as CharacterRow
      const data: Record<string, unknown> = { ...rest }
      for (const field of SETS) {
        const ids = rest[field]
        if (ids) data[field] = setToMap(ids)
      }
      // Array.from fills the holes of perks never marked.
      data.perks = Object.fromEntries(Array.from(perks, (n) => n ?? 0).flatMap((n, i) => (n > 0 ? [[String(i), n]] : [])))
      return plain(data)
    }
    case 'reveal': {
      const { id: _id, campaignId: _campaign, ...data } = row as RevealRow
      return data.kind === 'personalQuest' ? undefined : plain(data)
    }
    case 'progress': {
      const { campaignId: _campaign, ...data } = row as ScenarioProgressRow
      return plain(data)
    }
    default: {
      const { campaignId: _campaign, updatedAt: _at, state, ...data } = row as RunRow
      return plain({ ...data, state: encodeState(state) })
    }
  }
}

/** The row for this device. `local` gives back what never left it. */
export function decode<T extends EntityType>(type: T, shared: JsonObject, campaignId: string, local: EntityRows[T] | undefined, now: number): EntityRows[T] {
  const data = withinBounds(shared, countersOf(type))
  const row = (() => {
    switch (type) {
      case 'campaign':
        // Not "changed now": that would make it the current campaign on every tap of someone else.
        return { ...data, id: campaignId, updatedAt: (local as CampaignRow | undefined)?.updatedAt ?? now }
      case 'character': {
        const quest = (local as CharacterRow | undefined)?.personalQuest
        const { personalQuest: _never, ...rest } = data
        const next: Record<string, unknown> = { ...rest, campaignId, updatedAt: now }
        for (const field of SETS) if (isObject(data[field])) next[field] = mapToSet(data[field])
        const perks = isObject(data.perks) ? data.perks : {}
        const last = Math.max(-1, ...Object.keys(perks).map(Number).filter(Number.isInteger))
        next.perks = Array.from({ length: Math.min(last + 1, 100) }, (_, i) => perks[String(i)] ?? 0)
        if (quest !== undefined) next.personalQuest = quest
        return next
      }
      case 'reveal': {
        const id = (local as RevealRow | undefined)?.id
        return { ...data, campaignId, ...(id === undefined ? {} : { id }) }
      }
      case 'progress':
        return { ...data, campaignId }
      default:
        return { ...data, campaignId, updatedAt: now, state: decodeState(isObject(data.state) ? data.state : {}) }
    }
  })()
  return row as unknown as EntityRows[T]
}
