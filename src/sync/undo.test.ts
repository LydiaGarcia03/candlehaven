import { describe, expect, it } from 'vitest'
import type { CounterBounds, JsonObject } from './diff.ts'
import { applyReversal, joinReversals, reversal } from './undo.ts'

const bounds: CounterBounds = (path) => (path.at(-1) === 'hp' ? { min: 0, max: 10 } : undefined)
const run = (state: JsonObject): JsonObject => ({ id: 'r', state })
const back = (before: JsonObject, after: JsonObject, now: JsonObject) => applyReversal(run(now), reversal(run(before), run(after), bounds))

describe('taking back one action', () => {
  it('gives back what it took, over what the others changed since', () => {
    const now = { figures: { a: { hp: 5 }, b: { hp: 1 } } }
    expect(back({ figures: { a: { hp: 10 }, b: { hp: 4 } } }, { figures: { a: { hp: 8 }, b: { hp: 4 } } }, now)).toEqual(run({ figures: { a: { hp: 7 }, b: { hp: 1 } } }))
  })

  it('leaves alone a field someone changed after it', () => {
    expect(back({ fire: 'inert', ice: 'inert' }, { fire: 'strong', ice: 'strong' }, { fire: 'waning', ice: 'strong' })).toEqual(run({ fire: 'waning', ice: 'inert' }))
    expect(back({ fire: 'inert' }, { fire: 'strong' }, { fire: 'waning' })).toBeUndefined()
  })

  it('brings back a figure it removed', () => {
    expect(back({ figures: { a: { hp: 1 } } }, { figures: {} }, { figures: {} })).toEqual(run({ figures: { a: { hp: 1 } } }))
  })

  it('does not take away a room the others already fought in', () => {
    const before = { rooms: {}, figures: {} }
    const after = { rooms: { x: true }, figures: { m: { hp: 5 } } }
    expect(back(before, after, after)).toEqual(run(before))
    expect(back(before, after, { rooms: { x: true }, figures: { m: { hp: 3 } } })).toBeUndefined()
  })

  it('does not go back a turn or a round the table went on from', () => {
    expect(back({ activeTurn: 'a', acted: {} }, { activeTurn: 'b', acted: { a: true } }, { activeTurn: 'c', acted: { a: true, b: true } })).toBeUndefined()
    const before = { round: 1, figures: { a: { initiative: 18 } } }
    const after = { round: 2, figures: { a: {} } }
    expect(back(before, after, after)).toEqual(run(before))
    expect(back(before, after, { round: 2, figures: { a: { initiative: 40 } } })).toBeUndefined()
  })
})

describe('quick actions taken back as one', () => {
  const step = (before: JsonObject, after: JsonObject) => reversal(run(before), run(after), bounds)

  it('adds up the taps of this phone and leaves what the others did', () => {
    const joined = joinReversals(step({ a: { hp: 9 } }, { a: { hp: 8 } }), step({ a: { hp: 6 } }, { a: { hp: 5 } }))
    expect(applyReversal(run({ a: { hp: 5 } }), joined)).toEqual(run({ a: { hp: 7 } }))
  })

  it('goes back to before the first one in the other fields', () => {
    const joined = joinReversals(step({ fire: 'inert' }, { fire: 'strong' }), step({ fire: 'strong' }, { fire: 'waning' }))
    expect(applyReversal(run({ fire: 'waning' }), joined)).toEqual(run({ fire: 'inert' }))
  })

  it('has nothing left when a tap cancels the other', () => {
    expect(joinReversals(step({ a: { hp: 9 } }, { a: { hp: 8 } }), step({ a: { hp: 8 } }, { a: { hp: 9 } }))).toEqual([])
  })
})
