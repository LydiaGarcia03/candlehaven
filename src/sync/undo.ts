/**
 * Taking back one action without touching what the others did after it. Each action keeps the operations that reverse
 * it and what it had left in each field: a field someone changed since is left alone. Pure, no Firebase.
 */
import { applyOps, diff, isObject, sameJson, type CounterBounds, type FieldOp, type Json, type JsonObject } from './diff.ts'

export interface UndoOp {
  op: FieldOp
  /** What the action had left there. Absent when it had removed it. */
  left?: Json
}

function valueAt(data: JsonObject, path: readonly string[]): Json | undefined {
  let value: Json | undefined = data
  for (const key of path) value = isObject(value) ? value[key] : undefined
  return value
}

export function reversal(before: JsonObject, after: JsonObject, bounds: CounterBounds): UndoOp[] {
  return diff(after, before, bounds).map((op) => {
    const left = valueAt(after, op.path)
    return left === undefined ? { op } : { op, left }
  })
}

/** Where the fight is. With these moved on by someone else, going back would throw away what they did. */
const COURSE = new Set(['round', 'phase', 'activeTurn', 'outcome'])

/** What the table chose for a round: going back to the round before would mix the two. */
const isChoice = (path: readonly string[]) =>
  path[0] === 'state' && (path[1] === 'monsterGroups' || (path[1] === 'figures' && ['initiative', 'secondInitiative', 'longRest'].includes(path[3] ?? '')))

/** The record with the action taken back, or undefined when that is no longer possible. */
export function applyReversal(current: JsonObject, steps: readonly UndoOp[]): JsonObject | undefined {
  const ops: FieldOp[] = []
  const roundBack = steps.some(({ op }) => op.path[0] === 'state' && op.path[1] === 'round')
  for (const { op, left } of steps) {
    const parent = valueAt(current, op.path.slice(0, -1))
    const now = valueAt(current, op.path)
    if (op.op === 'inc') {
      if (typeof now === 'number') ops.push(op)
      continue
    }
    if (isObject(parent) && sameJson(now, left)) {
      ops.push(op)
      continue
    }
    if (op.path.length === 2 && op.path[0] === 'state' && COURSE.has(op.path[1] ?? '')) return undefined
    if (roundBack && isChoice(op.path)) return undefined
    // Something this action brought in (a room's monsters, a summon) that the others already played with.
    if (op.op === 'delete' && isObject(left) && now !== undefined) return undefined
  }
  return ops.length > 0 ? applyOps(current, ops) : undefined
}
