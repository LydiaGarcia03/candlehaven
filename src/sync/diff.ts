/**
 * What changed between two versions of a record, as small operations, and applying them again. Pure, no Firebase.
 * Counters (health, XP, gold…) travel as a difference, so two taps at the same time both count; everything else is
 * "the last change wins", field by field.
 */
export type Json = null | boolean | number | string | Json[] | { [key: string]: Json }
export type JsonObject = { [key: string]: Json }

export type FieldOp =
  | { path: string[]; op: 'set'; value: Json }
  | { path: string[]; op: 'inc'; by: number }
  | { path: string[]; op: 'delete' }

export interface Bounds {
  min: number
  max: number
}

/** The limits of a counter; undefined for a field that is not one. `parent` is the object that holds the field. */
export type CounterBounds = (path: readonly string[], parent: JsonObject) => Bounds | undefined

export const isObject = (value: Json | undefined): value is JsonObject => typeof value === 'object' && value !== null && !Array.isArray(value)

export const clamp = (value: number, { min, max }: Bounds) => Math.min(max, Math.max(min, value))

/** Same content, whatever the order of the keys: Firestore returns them sorted. */
export function sameJson(a: Json | undefined, b: Json | undefined): boolean {
  if (a === b) return true
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((v, i) => sameJson(v, b[i]))
  if (!isObject(a) || !isObject(b)) return false
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length && keys.every((k) => k in b && sameJson(a[k], b[k]))
}

export function diff(base: JsonObject, next: JsonObject, bounds: CounterBounds, path: readonly string[] = []): FieldOp[] {
  const ops: FieldOp[] = []
  for (const key of new Set([...Object.keys(base), ...Object.keys(next)])) {
    const here = [...path, key]
    const was = base[key]
    const is = next[key]
    if (is === undefined) ops.push({ path: here, op: 'delete' })
    else if (isObject(was) && isObject(is)) ops.push(...diff(was, is, bounds, here))
    else {
      const limits = typeof was === 'number' && typeof is === 'number' ? bounds(here, next) : undefined
      if (limits && typeof was === 'number' && typeof is === 'number') {
        // Two hits at once can leave the shared number out of its limits. Each device shows it within them, and that
        // alone is not a change; the next real one writes the right number.
        const shown = clamp(was, limits)
        if (shown === is) continue
        ops.push(shown === was ? { path: here, op: 'inc', by: is - was } : { path: here, op: 'set', value: is })
      } else if (!sameJson(was, is)) ops.push({ path: here, op: 'set', value: is })
    }
  }
  return ops
}

/** Applies operations the way Firestore does: a missing parent is created, a missing counter starts at 0. */
export function applyOps(base: JsonObject, ops: readonly FieldOp[]): JsonObject {
  const result = structuredClone(base)
  for (const op of ops) {
    const last = op.path.at(-1)
    if (last === undefined) continue
    let parent: JsonObject | undefined = result
    for (const key of op.path.slice(0, -1)) {
      const child: Json | undefined = parent[key]
      if (isObject(child)) parent = child
      else if (op.op === 'delete') {
        parent = undefined
        break
      } else {
        const created: JsonObject = {}
        parent[key] = created
        parent = created
      }
    }
    if (!parent) continue
    if (op.op === 'delete') delete parent[last]
    else if (op.op === 'set') parent[last] = structuredClone(op.value)
    else {
      const current = parent[last]
      parent[last] = (typeof current === 'number' ? current : 0) + op.by
    }
  }
  return result
}
