import { describe, expect, it } from 'vitest'
import { doorsApart, roomAccess, type LinkedRoom } from './rooms.ts'

/** Invented maps: `{ 1: [2, 3] }` has doors from room 1 to rooms 2 and 3. */
const map = (doors: Record<number, number[]>): LinkedRoom[] => Object.entries(doors).map(([n, rooms]) => ({ roomNumber: Number(n), rooms }))
const at = (doors: Record<number, number[]>, ...opened: number[]) => roomAccess(map(doors), new Set(opened))

describe('which rooms can be opened', () => {
  const line = { 1: [2], 2: [3], 3: [4], 4: [] }

  it('one after the other: the next one now, the others after the ones on the way', () => {
    const access = at(line, 1)
    expect(access.get(1)).toEqual({ state: 'open' })
    expect(access.get(2)).toEqual({ state: 'ready', from: [1] })
    expect(access.get(3)).toEqual({ state: 'behind', need: 'any', first: [2] })
    expect(access.get(4)).toEqual({ state: 'behind', need: 'all', first: [2, 3] })
    expect(doorsApart(access)).toBe(false)
  })

  it('every door of the same room at once', () => {
    const access = at({ 1: [2, 3, 4], 2: [], 3: [], 4: [] }, 1)
    expect([2, 3, 4].map((n) => access.get(n)?.state)).toEqual(['ready', 'ready', 'ready'])
    expect(doorsApart(access)).toBe(false)
  })

  it('a room with two ways in opens after either one', () => {
    const loop = { 1: [2, 3], 2: [4], 3: [4], 4: [] }
    expect(at(loop, 1).get(4)).toEqual({ state: 'behind', need: 'any', first: [2, 3] })
    expect(at(loop, 1, 2).get(4)).toEqual({ state: 'ready', from: [2] })
    // Room 3 also has a door to room 4, listed only on the side of room 3.
    expect(at(loop, 1, 2, 4).get(3)).toEqual({ state: 'ready', from: [1, 4] })
  })

  it('of two ways, asks for the shortest', () => {
    expect(at({ 1: [2, 5], 2: [3], 3: [4], 4: [], 5: [4] }, 1).get(4)).toEqual({ state: 'behind', need: 'any', first: [5] })
  })

  it('knows when the doors are in different rooms', () => {
    expect(doorsApart(at({ 1: [2, 3], 2: [4], 3: [], 4: [] }, 1, 2))).toBe(true)
  })

  it('never locks a room that nothing leads to', () => {
    expect(at({ 1: [9], 2: [] }, 1).get(2)).toEqual({ state: 'ready', from: [] })
    expect(at(line).get(3)).toEqual({ state: 'ready', from: [] })
  })
})
