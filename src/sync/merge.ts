/** Bringing together what this device changed and what arrived from the others, for one shared record. Pure. */
import { applyOps, diff, type CounterBounds, type FieldOp, type JsonObject } from './diff.ts'

/** A record as the server has it. Deleted ones stay as a mark, so the other devices learn about it. */
export interface SharedState {
  deleted: boolean
  data: JsonObject
}

export type Change = { kind: 'put'; data: JsonObject } | { kind: 'patch'; ops: FieldOp[] } | { kind: 'remove' }

export function applyChange(state: SharedState | undefined, change: Change): SharedState {
  if (change.kind === 'put') return { deleted: false, data: change.data }
  const base = state ?? { deleted: false, data: {} }
  return change.kind === 'remove' ? { ...base, deleted: true } : { ...base, data: applyOps(base.data, change.ops) }
}

/** What takes the shared state to the local record (absent when deleted here). Undefined when nothing changed. */
export function changeBetween(state: SharedState | undefined, local: JsonObject | undefined, bounds: CounterBounds): Change | undefined {
  const alive = state !== undefined && !state.deleted
  if (local === undefined) return alive ? { kind: 'remove' } : undefined
  if (!alive) return { kind: 'put', data: local }
  const ops = diff(state.data, local, bounds)
  return ops.length > 0 ? { kind: 'patch', ops } : undefined
}

export interface MergeInput {
  /** The server's last known state here. */
  shadow: SharedState | undefined
  local: JsonObject | undefined
  /** Sent, with no confirmation yet. */
  inFlight: Change | undefined
  /** Whether `remote` already has what is in flight. */
  acked: boolean
  remote: SharedState
}

/** The record this device should show now: the server's, plus whatever was changed here and is not there yet. */
export function merge({ shadow, local, inFlight, acked, remote }: MergeInput, bounds: CounterBounds): JsonObject | undefined {
  const known = inFlight ? applyChange(shadow, inFlight) : shadow
  // First contact with a record both sides have: the shared one wins.
  if (known === undefined && !remote.deleted) return remote.data
  const pending = changeBetween(known, local, bounds)
  if (remote.deleted && known !== undefined && !known.deleted) return undefined
  const base = inFlight && !acked ? applyChange(remote, inFlight) : remote
  const next = pending ? applyChange(base, pending) : base
  return next.deleted ? undefined : next.data
}
