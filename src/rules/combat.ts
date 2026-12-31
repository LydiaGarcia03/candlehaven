/**
 * The state of a fight and every change to it, as pure functions. src/db/ stores the state and keeps the
 * previous ones for Desfazer; screens call these through it. Game content (health from the class, monster
 * stats) comes resolved from src/reveal/: these functions only see numbers and IDs.
 */
import type { ConditionId } from '../content/glossary.ts'
import { applyCondition, endTurn as endConditionTurn, heal, removeCondition, type ActiveCondition } from './conditions.ts'
import { INERT_BOARD, waneAll, type ElementBoard, type ElementId, type ElementState } from './elements.ts'
import { killGoal } from './goal.ts'
import { LONG_REST_INITIATIVE, standeeOrder, turnOrder, type HeroTurn, type MonsterTurn } from './initiative.ts'
import { nextStandees, type MonsterRank } from './monsters.ts'
import type { Difficulty } from './scenario-level.ts'

/**
 * `tracking`: the table works out every number and enters the result; conditions are reminders.
 * `calculated`: the app works out attacks from the base value and the modifier drawn (phase 2d).
 */
export type CombatMode = 'tracking' | 'calculated'

export type RevealRefState = { kind: string; id: string }

interface FigureBase {
  /** Unique within the fight. */
  key: string
  hp: number
  maxHp: number
  conditions: ActiveCondition[]
}

export interface HeroFigure extends FigureBase {
  kind: 'hero'
  /** The campaign character this hero is, so the end of the scenario can apply XP and gold to the sheet. */
  characterId?: string
  classId: string
  name: string
  level: number
  initiative?: number
  secondInitiative?: number
  longRest: boolean
  /** Order chosen by the table on a full tie. */
  tieBreak: number
  xp: number
  coins: number
  /** Gold from chests, besides the coins. */
  gold: number
  exhausted: boolean
  /** Items taken into the scenario, chosen before it starts. */
  items?: string[]
}

export interface MonsterFigure extends FigureBase {
  kind: 'monster'
  monsterId: string
  rank: MonsterRank
  standee: number
  /** Adjustment from the scenario book, e.g. "+1". */
  adjustment: string
  /** The round another monster summoned it: it does not act in that round, nor drops a coin. Absent for the ones of a room. */
  summonedRound?: number
}

export interface SummonFigure extends FigureBase {
  kind: 'summon'
  summonerKey: string
  name: string
  /** The round it was summoned: it does not act in that round. */
  summonedRound: number
  attack?: number
  movement?: number
  range?: number
}

export type Figure = HeroFigure | MonsterFigure | SummonFigure

export interface MonsterGroup {
  /** Initiative of the ability card drawn this round; undefined until entered. */
  initiative?: number
  tieBreak: number
}

export interface CombatState {
  scenarioId: string
  mode: CombatMode
  level: number
  difficulty: Difficulty
  solo: boolean
  round: number
  phase: 'initiative' | 'turns' | 'ended'
  /** Turn IDs (hero key or monster ID) that already acted this round. */
  acted: string[]
  /**
   * The turn being played. Kept explicitly so monsters entering mid-turn (a door opened) never take the
   * turn away from whoever is acting; they come in order when this turn ends.
   */
  activeTurn?: string
  elements: ElementBoard
  /** Rooms opened, as `${place}:${roomNumber}`: the scenario or section ID and the room number. */
  openedRooms: string[]
  /** Chests whose reward was already applied. */
  appliedChests: string[]
  /** Who each applied chest went to, by hero key. Absent in fights started before this was kept. */
  chestOwners?: Record<string, string>
  figures: Figure[]
  monsterGroups: Record<string, MonsterGroup>
  /** Discoveries of this run. For a one-off scenario they never touch a campaign. */
  reveals: RevealRefState[]
  objectiveNote: string
  outcome?: 'victory' | 'defeat'
}

// ------------------------------------------------------------------ creating

export interface NewHero {
  characterId?: string
  classId: string
  name: string
  level: number
  maxHp: number
  items?: readonly string[]
}

/** A monster about to enter play, with its stats already resolved. */
export interface NewMonster {
  monsterId: string
  rank: MonsterRank
  adjustment: string
  maxHp: number
  /** Standees in the box for this monster. */
  standees: number
}

export interface CombatSetup {
  scenarioId: string
  mode: CombatMode
  level: number
  difficulty: Difficulty
  solo: boolean
  heroes: readonly NewHero[]
  reveals?: readonly RevealRefState[]
}

export function createCombat(setup: CombatSetup): CombatState {
  return {
    scenarioId: setup.scenarioId,
    mode: setup.mode,
    level: setup.level,
    difficulty: setup.difficulty,
    solo: setup.solo,
    round: 1,
    phase: 'initiative',
    acted: [],
    elements: INERT_BOARD,
    openedRooms: [],
    appliedChests: [],
    figures: setup.heroes.map((h, index): HeroFigure => ({
      ...(h.characterId === undefined ? {} : { characterId: h.characterId }),
      kind: 'hero',
      key: `hero-${index + 1}`,
      classId: h.classId,
      name: h.name,
      level: h.level,
      hp: h.maxHp,
      maxHp: h.maxHp,
      conditions: [],
      longRest: false,
      tieBreak: index,
      xp: 0,
      coins: 0,
      gold: 0,
      exhausted: false,
      ...(h.items && h.items.length > 0 ? { items: [...h.items] } : {}),
    })),
    monsterGroups: {},
    reveals: [...(setup.reveals ?? [])],
    objectiveNote: '',
  }
}

// ------------------------------------------------------------------ queries

export const heroes = (state: CombatState) => state.figures.filter((f): f is HeroFigure => f.kind === 'hero')
/** What each hero takes from the fight, for rules/scenario-end.ts. */
export const heroTallies = (state: CombatState) => heroes(state).map((h) => ({ id: h.key, xp: h.xp, coins: h.coins, gold: h.gold }))
export const monsters = (state: CombatState) => state.figures.filter((f): f is MonsterFigure => f.kind === 'monster')
/** A monster at 0 stays on the screen, out of the fight, until the turn ends: the others do not move under the finger. */
export const isDefeated = (f: Figure) => f.kind === 'monster' && f.hp <= 0
const withoutDefeated = (state: CombatState): CombatState => (state.figures.some(isDefeated) ? { ...state, figures: state.figures.filter((f) => !isDefeated(f)) } : state)
/** Summoned in this round, by a hero or by a monster: it only acts from the next one on. */
export const justArrived = (state: CombatState, f: Figure) => f.kind !== 'hero' && f.summonedRound === state.round
/** Whether there is still someone to act in this turn. */
export const hasFighters = (state: CombatState, turn: CombatTurn) => turn.kind === 'hero' || turn.standees.some((m) => !isDefeated(m) && !justArrived(state, m))
/** Everyone left of this type was summoned in this round: it has no turn until the next one. */
export const waitsForNextRound = (state: CombatState, turn: CombatTurn) => !hasFighters(state, turn) && turn.kind === 'monster' && turn.standees.some((m) => !isDefeated(m))
export const summonsOf = (state: CombatState, heroKey: string) =>
  state.figures.filter((f): f is SummonFigure => f.kind === 'summon' && f.summonerKey === heroKey)

export type CombatTurn = (HeroTurn & { hero: HeroFigure; summons: SummonFigure[] }) | (MonsterTurn & { standees: MonsterFigure[] })

/** Who acts this round, in order. Exhausted heroes and monster types with nobody left are out. */
export function roundOrder(state: CombatState): CombatTurn[] {
  const heroTurns = heroes(state)
    .filter((h) => !h.exhausted)
    .map((hero): CombatTurn => {
      const turn: CombatTurn = {
        kind: 'hero',
        id: hero.key,
        initiative: hero.longRest ? LONG_REST_INITIATIVE : (hero.initiative ?? LONG_REST_INITIATIVE),
        tieBreak: hero.tieBreak,
        hero,
        summons: summonsOf(state, hero.key),
      }
      if (!hero.longRest && hero.secondInitiative !== undefined) turn.secondInitiative = hero.secondInitiative
      return turn
    })
  const monsterTurns = Object.entries(state.monsterGroups).flatMap(([monsterId, group]) => {
    const standees = standeeOrder(monsters(state).filter((m) => m.monsterId === monsterId))
    if (standees.length === 0 || (state.phase !== 'turns' && standees.every(isDefeated))) return []
    const turn: CombatTurn = { kind: 'monster', id: monsterId, initiative: group.initiative ?? LONG_REST_INITIATIVE, tieBreak: group.tieBreak, standees }
    return [turn]
  })
  return turnOrder<CombatTurn>([...heroTurns, ...monsterTurns])
}

/** The turn being played; if that figure left (defeated, exhausted), the first in order that has not acted. */
export function currentTurn(state: CombatState): CombatTurn | undefined {
  if (state.phase !== 'turns') return undefined
  const order = roundOrder(state)
  return order.find((t) => t.id === state.activeTurn) ?? order.find((t) => !state.acted.includes(t.id) && hasFighters(state, t))
}

/** Every hero is out: exhausted, or at 0. */
const partyIsOut = (state: CombatState) => heroes(state).every((h) => h.exhausted || h.hp <= 0)
const monstersLeft = (state: CombatState) => monsters(state).some((m) => !isDefeated(m))

/**
 * Every hero is out, with no turn of theirs still to come this round, and monsters are left: the scenario
 * is lost (docs/regras.md, "Fim do cenário"). With no monster left the objective may have been met: the table decides.
 */
function isLost(state: CombatState): boolean {
  return (
    heroes(state).length > 0 &&
    partyIsOut(state) &&
    monstersLeft(state) &&
    !roundOrder(state).some((t) => t.kind === 'hero' && !state.acted.includes(t.id))
  )
}

/** The goal as the scenario book words it, and every room of the scenario, with the ones a boss starts in. */
export interface ScenarioGoal {
  text: string | undefined
  rooms: readonly { id: string; boss: boolean }[]
}

/**
 * Where a goal that only asks to defeat enemies stands once none is left in play: `met`, or `roomsLeft` when a closed room still
 * counts. Undefined while an enemy stands, for any other goal, for one the table rewrote and with every hero out: the table decides.
 */
export function goalStanding(state: CombatState, goal: ScenarioGoal): 'met' | 'roomsLeft' | undefined {
  const kind = state.objectiveNote ? undefined : killGoal(goal.text)
  if (!kind || goal.rooms.length === 0 || monstersLeft(state) || partyIsOut(state)) return undefined
  const counted = kind === 'all' ? goal.rooms : goal.rooms.filter((r) => r.boss)
  return counted.every((r) => state.openedRooms.includes(r.id)) ? 'met' : 'roomsLeft'
}

/** Everyone whose initiative is still missing for the round. */
export function missingInitiatives(state: CombatState): string[] {
  const missingHeroes = heroes(state)
    .filter((h) => !h.exhausted && !h.longRest && h.initiative === undefined)
    .map((h) => h.key)
  const missingMonsters = roundOrder(state)
    .filter((t) => t.kind === 'monster' && state.monsterGroups[t.id]?.initiative === undefined)
    .map((t) => t.id)
  return [...missingHeroes, ...missingMonsters]
}

/** The figures that act in a turn: not the ones summoned in this round. */
const actingKeys = (state: CombatState, turn: CombatTurn): string[] =>
  (turn.kind === 'hero' ? [turn.hero, ...turn.summons] : turn.standees).filter((f) => !justArrived(state, f)).map((f) => f.key)

/** Whether a figure is acting right now: conditions applied now last through its next turn too. */
function isActing(state: CombatState, key: string): boolean {
  const turn = currentTurn(state)
  return turn !== undefined && actingKeys(state, turn).includes(key)
}

// ------------------------------------------------------------------ changes

const updateFigure = (state: CombatState, key: string, change: (f: Figure) => Figure): CombatState => ({
  ...state,
  figures: state.figures.map((f) => (f.key === key ? change(f) : f)),
})

export function changeHp(state: CombatState, key: string, delta: number): CombatState {
  const figure = state.figures.find((f) => f.key === key)
  if (!figure || Math.min(figure.maxHp, Math.max(0, figure.hp + delta)) === figure.hp) return state
  return updateFigure(state, key, (f) => ({ ...f, hp: Math.min(f.maxHp, Math.max(0, f.hp + delta)) }))
}

/**
 * Damage already worked out by the table. A summon at 0 leaves the board; a monster too, when the turn ends;
 * a hero stays at 0 until the table marks them exhausted.
 */
export function damage(state: CombatState, key: string, amount: number): CombatState {
  const next = changeHp(state, key, -Math.max(0, amount))
  const figure = next.figures.find((f) => f.key === key)
  const waits = figure?.kind === 'hero' || (figure?.kind === 'monster' && state.phase === 'turns')
  return figure && !waits && figure.hp <= 0 ? removeFigure(next, key) : next
}

/** A heal: with Veneno it only removes the poison; it also removes Ferimento (docs/regras.md). */
export function healFigure(state: CombatState, key: string, amount: number): CombatState {
  return updateFigure(state, key, (f) => {
    const healed = heal(f.hp, f.maxHp, Math.max(0, amount), f.conditions)
    return { ...f, hp: healed.health, conditions: healed.conditions }
  })
}

/** Applies an opened chest to the hero who looted it: gold and XP go to them; items and scenarios become discovered. */
export function applyChest(
  state: CombatState,
  chestId: string,
  heroKey: string,
  reward: { gold?: number; xp?: number; reveals?: readonly RevealRefState[] },
): CombatState {
  if (state.appliedChests.includes(chestId)) return state
  let next = updateFigure(state, heroKey, (f) =>
    f.kind === 'hero' ? { ...f, gold: f.gold + (reward.gold ?? 0), xp: f.xp + (reward.xp ?? 0) } : f,
  )
  for (const r of reward.reveals ?? []) next = addReveal(next, r.kind, r.id)
  return { ...next, appliedChests: [...next.appliedChests, chestId], chestOwners: { ...next.chestOwners, [chestId]: heroKey } }
}

export function setCondition(state: CombatState, key: string, id: ConditionId, on: boolean): CombatState {
  const duringOwnTurn = isActing(state, key)
  return updateFigure(state, key, (f) => ({
    ...f,
    conditions: on ? applyCondition(f.conditions, id, duringOwnTurn) : removeCondition(f.conditions, id),
  }))
}

export function changeHeroTally(state: CombatState, key: string, field: 'xp' | 'coins' | 'gold', delta: number): CombatState {
  return updateFigure(state, key, (f) => (f.kind === 'hero' ? { ...f, [field]: Math.max(0, f[field] + delta) } : f))
}

export function setElement(state: CombatState, element: ElementId, value: ElementState): CombatState {
  return { ...state, elements: { ...state.elements, [element]: value } }
}

export function setHeroInitiative(
  state: CombatState,
  key: string,
  choice: { initiative: number; secondInitiative?: number } | 'longRest',
): CombatState {
  return updateFigure(state, key, (f) => {
    if (f.kind !== 'hero') return f
    if (choice === 'longRest') return { ...f, longRest: true, initiative: undefined, secondInitiative: undefined }
    return { ...f, longRest: false, initiative: choice.initiative, secondInitiative: choice.secondInitiative }
  })
}

/** One of the two cards: 1 is the card that sets the initiative, 2 the other one (for ties). */
export function setHeroCard(state: CombatState, key: string, card: 1 | 2, value: number): CombatState {
  return updateFigure(state, key, (f) => {
    if (f.kind !== 'hero') return f
    return card === 1 ? { ...f, longRest: false, initiative: value } : { ...f, longRest: false, secondInitiative: value }
  })
}

/** Changed their mind about the long rest: the initiative is asked again. */
export function cancelLongRest(state: CombatState, key: string): CombatState {
  return updateFigure(state, key, (f) => (f.kind === 'hero' ? { ...f, longRest: false } : f))
}

export function setMonsterInitiative(state: CombatState, monsterId: string, initiative: number): CombatState {
  const group = state.monsterGroups[monsterId] ?? { tieBreak: Object.keys(state.monsterGroups).length }
  return { ...state, monsterGroups: { ...state.monsterGroups, [monsterId]: { ...group, initiative } } }
}

/** All initiatives in: the turns begin. */
export function startTurns(state: CombatState): CombatState {
  const started: CombatState = { ...withoutDefeated(state), phase: 'turns', acted: [], activeTurn: undefined }
  return { ...started, activeTurn: roundOrder(started)[0]?.id }
}

/**
 * Ends the current turn: the defeated leave and the expiring conditions of whoever acted count down. After the last turn comes the
 * cleanup: elements wane, the round advances and initiatives are asked again. With every hero out it ends the scenario in defeat,
 * and at the end of the round in which the `goal` was met, in victory. Both keep the fight as it was, so that reopening goes back
 * to this turn. Without the `goal` only the round ends.
 */
export function endTurn(state: CombatState, goal?: ScenarioGoal): CombatState {
  if (state.phase !== 'turns') return state
  // None when the last one to act left in the middle of their turn: only the round is left to end.
  const turn = currentTurn(state)
  const keys = turn ? actingKeys(state, turn) : []
  const afterTurn: CombatState = withoutDefeated({
    ...state,
    acted: turn ? [...state.acted, turn.id] : state.acted,
    activeTurn: undefined,
    figures: state.figures.map((f) => (keys.includes(f.key) ? { ...f, conditions: endConditionTurn(f.conditions) } : f)),
  })
  const end = (outcome: 'victory' | 'defeat') => endScenario(turn ? { ...state, activeTurn: turn.id } : state, outcome)
  if (isLost(afterTurn)) return end('defeat')
  const next = currentTurn(afterTurn)
  if (next) return { ...afterTurn, activeTurn: next.id }
  return goal && goalStanding(afterTurn, goal) === 'met' ? end('victory') : endRound(afterTurn)
}

function endRound(state: CombatState): CombatState {
  return {
    ...state,
    phase: 'initiative',
    round: state.round + 1,
    acted: [],
    activeTurn: undefined,
    elements: waneAll(state.elements),
    figures: state.figures.map((f) =>
      f.kind === 'hero' ? { ...f, initiative: undefined, secondInitiative: undefined, longRest: false } : f,
    ),
    monsterGroups: Object.fromEntries(
      Object.entries(state.monsterGroups).map(([id, group]) => [id, { tieBreak: group.tieBreak }]),
    ),
  }
}

/**
 * "Abrimos a porta": puts the room's monsters in play, each with the next free standee number of its type.
 * Monsters beyond the standees in the box are not placed (the table is out of standees too).
 */
export function openRoom(state: CombatState, roomId: string, newMonsters: readonly NewMonster[]): CombatState {
  if (state.openedRooms.includes(roomId)) return state
  return addMonsters({ ...state, openedRooms: [...state.openedRooms, roomId] }, newMonsters)
}

export function addMonsters(state: CombatState, newMonsters: readonly NewMonster[]): CombatState {
  // The standees of the defeated are free again.
  let next = withoutDefeated(state)
  for (const m of newMonsters) {
    const [free] = nextStandees(standeesInUse(next, m.monsterId), 1, m.standees)
    if (free !== undefined) next = placeMonster(next, m, free)
  }
  return next
}

/** The standees of this type on the board. The defeated leave theirs free. */
export const standeesInUse = (state: CombatState, monsterId: string) =>
  monsters(state).filter((m) => m.monsterId === monsterId && !isDefeated(m)).map((m) => m.standee)

/** The key of a monster: its type and its standee, one of each on the board. */
export const monsterKey = (monsterId: string, standee: number) => `${monsterId}#${standee}`

function placeMonster(state: CombatState, m: NewMonster, standee: number, arrival: Partial<MonsterFigure> = {}): CombatState {
  const figure: MonsterFigure = {
    kind: 'monster',
    key: monsterKey(m.monsterId, standee),
    monsterId: m.monsterId,
    rank: m.rank,
    standee,
    adjustment: m.adjustment,
    hp: m.maxHp,
    maxHp: m.maxHp,
    conditions: [],
    ...arrival,
  }
  const groups = state.monsterGroups[m.monsterId]
    ? state.monsterGroups
    : { ...state.monsterGroups, [m.monsterId]: { tieBreak: Object.keys(state.monsterGroups).length } }
  return { ...state, figures: [...state.figures, figure], monsterGroups: groups }
}

/**
 * A monster summoned by another, with the standee drawn (docs/regras.md, "Monstros"). `hp`: when it enters with less than its
 * maximum. With that standee already on the board nothing changes: someone else has just put it there.
 */
export function summonMonster(state: CombatState, monster: NewMonster, standee: number, hp = monster.maxHp): CombatState {
  if (standeesInUse(state, monster.monsterId).includes(standee)) return state
  return placeMonster(withoutDefeated(state), monster, standee, { hp: Math.min(monster.maxHp, Math.max(1, hp)), summonedRound: state.round })
}

/** The standee actually drawn has another number: swap it (with the one using it, if any). */
export function changeStandee(state: CombatState, key: string, standee: number): CombatState {
  const figure = state.figures.find((f) => f.key === key)
  if (!figure || figure.kind !== 'monster') return state
  const other = monsters(state).find((m) => m.monsterId === figure.monsterId && m.standee === standee)
  return {
    ...state,
    figures: state.figures.map((f) => {
      if (f.kind !== 'monster') return f
      if (f.key === key) return { ...f, standee, key: monsterKey(f.monsterId, standee) }
      if (other && f.key === other.key) return { ...f, standee: figure.standee, key: monsterKey(f.monsterId, figure.standee) }
      return f
    }),
  }
}

/** A monster or summon defeated leaves the board. */
export function removeFigure(state: CombatState, key: string): CombatState {
  return { ...state, figures: state.figures.filter((f) => f.key !== key) }
}

/** An exhausted hero leaves, and so do their summons (docs/regras.md, "Invocações"). */
export function setExhausted(state: CombatState, key: string, exhausted: boolean): CombatState {
  const next = updateFigure(state, key, (f) => (f.kind === 'hero' ? { ...f, exhausted } : f))
  if (!exhausted) return next
  return { ...next, figures: next.figures.filter((f) => !(f.kind === 'summon' && f.summonerKey === key)) }
}

export function addSummon(
  state: CombatState,
  summonerKey: string,
  summon: { name: string; maxHp: number; attack?: number; movement?: number; range?: number },
  /** Tells apart two summons made at the same moment on two phones. */
  tag = '',
): CombatState {
  const keyOf = (n: number) => `summon-${state.round}-${n}${tag && `-${tag}`}`
  let count = state.figures.filter((f) => f.kind === 'summon').length + 1
  while (state.figures.some((f) => f.key === keyOf(count))) count++
  const figure: SummonFigure = {
    kind: 'summon',
    key: keyOf(count),
    summonerKey,
    name: summon.name,
    summonedRound: state.round,
    hp: summon.maxHp,
    maxHp: summon.maxHp,
    conditions: [],
    attack: summon.attack,
    movement: summon.movement,
    range: summon.range,
  }
  return { ...state, figures: [...state.figures, figure] }
}

export function addReveal(state: CombatState, kind: string, id: string): CombatState {
  if (state.reveals.some((r) => r.kind === kind && r.id === id)) return state
  return { ...state, reveals: [...state.reveals, { kind, id }] }
}

export function removeReveal(state: CombatState, kind: string, id: string): CombatState {
  return { ...state, reveals: state.reveals.filter((r) => !(r.kind === kind && r.id === id)) }
}

export function setMode(state: CombatState, mode: CombatMode): CombatState {
  return { ...state, mode }
}

/** The goal as the table rewrote it for this fight. Empty: the one of the scenario book. */
export function setObjectiveNote(state: CombatState, note: string): CombatState {
  return note === state.objectiveNote ? state : { ...state, objectiveNote: note }
}

/** The end was a mistake: back to where the fight was. */
export function reopenScenario(state: CombatState): CombatState {
  if (state.phase !== 'ended') return state
  const { outcome: _outcome, ...rest } = state
  return { ...rest, phase: state.activeTurn === undefined ? 'initiative' : 'turns' }
}

export function endScenario(state: CombatState, outcome: 'victory' | 'defeat'): CombatState {
  return { ...state, phase: 'ended', outcome }
}
