import { describe, expect, it } from 'vitest'
import { requirementsMet, scenarioSituation, type Earned } from './scenario-availability.ts'

// Made-up achievements: no game content.
const earned = (achievements: string[], completed: string[] = [], blocked: string[] = []): Earned => ({
  achievements: new Set(achievements),
  completed: new Set(completed),
  blocked: new Set(blocked),
})

describe('scenario requirements', () => {
  it('is met with no requirement', () => {
    expect(requirementsMet([], new Set())).toBe(true)
  })

  it('needs every achievement of one alternative', () => {
    const reqs = [{ party: ['a'], global: ['b'] }, { global: ['c'] }]
    expect(requirementsMet(reqs, new Set(['party:a']))).toBe(false)
    expect(requirementsMet(reqs, new Set(['party:a', 'global:b']))).toBe(true)
    expect(requirementsMet(reqs, new Set(['global:c']))).toBe(true)
  })

  it('reads "!" as an achievement that must not be earned', () => {
    const reqs = [{ global: ['!x'] }]
    expect(requirementsMet(reqs, new Set())).toBe(true)
    expect(requirementsMet(reqs, new Set(['global:x']))).toBe(false)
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
