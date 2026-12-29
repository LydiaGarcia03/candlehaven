import { describe, expect, it } from 'vitest'
import { requirementsMet, scenarioSituation, type Earned } from './scenario-availability.ts'

// Made-up achievements: no game content.
const held = (...ids: string[]) => new Map(ids.map((id): [string, number] => [id, ids.filter((x) => x === id).length]))
const earned = (achievements: string[], completed: string[] = [], blocked: string[] = []): Earned => ({
  achievements: held(...achievements),
  completed: new Set(completed),
  blocked: new Set(blocked),
})

describe('scenario requirements', () => {
  it('is met with no requirement', () => {
    expect(requirementsMet([], held())).toBe(true)
  })

  it('needs every achievement of one alternative', () => {
    const reqs = [{ party: ['a'], global: ['b'] }, { global: ['c'] }]
    expect(requirementsMet(reqs, held('party:a'))).toBe(false)
    expect(requirementsMet(reqs, held('party:a', 'global:b'))).toBe(true)
    expect(requirementsMet(reqs, held('global:c'))).toBe(true)
  })

  it('counts how many times it was earned, and ignores spaces and capitals', () => {
    expect(requirementsMet([{ global: ['x-y:2'] }], held('global:x-y'))).toBe(false)
    expect(requirementsMet([{ global: ['x-y:2'] }], held('global:x-y', 'global:x-y'))).toBe(true)
    expect(requirementsMet([{ party: ['!X y'] }], held('party:x-y'))).toBe(false)
  })

  it('reads "!" as an achievement that must not be earned', () => {
    const reqs = [{ global: ['!x'] }]
    expect(requirementsMet(reqs, held())).toBe(true)
    expect(requirementsMet(reqs, held('global:x'))).toBe(false)
  })
})

describe('scenario situation', () => {
  it('is won, blocked or open', () => {
    expect(scenarioSituation('1', [], earned([], ['1']))).toBe('won')
    expect(scenarioSituation('2', [], earned([], [], ['2']))).toBe('blocked')
    expect(scenarioSituation('3', [{ party: ['a'] }], earned([]))).toBe('blocked')
    expect(scenarioSituation('3', [{ party: ['a'] }], earned(['party:a']))).toBe('open')
  })
})
