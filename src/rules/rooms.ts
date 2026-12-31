/** Which rooms can be opened now, and which ones must be opened first to reach the others. */

/** A room and the rooms its doors lead to, as in the game data. */
export interface LinkedRoom {
  roomNumber: number
  rooms?: readonly number[]
}

export type RoomAccess =
  | { state: 'open' }
  /** Its door is in an open room. `from`: those rooms; empty when the data links it to none. */
  | { state: 'ready'; from: number[] }
  /** Behind closed rooms. `any`: one of these is enough. `all`: every one of these, in this order. */
  | { state: 'behind'; need: 'any' | 'all'; first: number[] }

/** Where each room stands, by room number. A door leads both ways, even when the data lists it on one side only. */
export function roomAccess(rooms: readonly LinkedRoom[], opened: ReadonlySet<number>): Map<number, RoomAccess> {
  const beside = new Map(rooms.map((r) => [r.roomNumber, new Set<number>()]))
  for (const { roomNumber, rooms: leadsTo = [] } of rooms) {
    for (const other of leadsTo) {
      if (!beside.has(other)) continue
      beside.get(roomNumber)?.add(other)
      beside.get(other)?.add(roomNumber)
    }
  }

  // The shortest way from the open rooms to each other room: the rooms to open, ending in the room itself.
  const ways = new Map<number, number[]>([...beside.keys()].filter((n) => opened.has(n)).map((n) => [n, []]))
  const queue = [...ways.keys()]
  for (const n of queue) {
    for (const next of beside.get(n) ?? []) {
      if (ways.has(next)) continue
      ways.set(next, [...(ways.get(n) ?? []), next])
      queue.push(next)
    }
  }

  const access = (n: number): RoomAccess => {
    const neighbors = [...(beside.get(n) ?? [])].sort((a, b) => a - b)
    const before = ways.get(n)?.slice(0, -1)
    if (opened.has(n)) return { state: 'open' }
    // Nothing leads to it, so nothing can be asked first: the table decides.
    if (!before) return { state: 'ready', from: [] }
    if (before.length === 0) return { state: 'ready', from: neighbors.filter((k) => opened.has(k)) }
    if (before.length === 1) return { state: 'behind', need: 'any', first: neighbors.filter((k) => ways.get(k)?.length === 1) }
    return { state: 'behind', need: 'all', first: before }
  }
  return new Map(rooms.map((r) => [r.roomNumber, access(r.roomNumber)]))
}

/** Whether the doors that can be opened now are in different rooms: only then is it worth saying where each one is. */
export function doorsApart(access: ReadonlyMap<number, RoomAccess>): boolean {
  return new Set([...access.values()].flatMap((a) => (a.state === 'ready' ? a.from : []))).size > 1
}
