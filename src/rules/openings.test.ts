import { expect, it } from 'vitest'
import { tableOpenings } from './openings.ts'

const ids = (over: Partial<Parameters<typeof tableOpenings>[0]>) => tableOpenings({ donations: 0, reputation: 0, held: () => 0, ...over }).map((o) => o.id)

it('lists only the conditions already met', () => {
  expect(ids({})).toEqual([])
  expect(ids({ donations: 90, reputation: 9 })).toEqual([])
  expect(ids({ donations: 100, reputation: -9 })).toEqual(['donations'])
  expect(ids({ reputation: 10 })).toEqual(['reputation-plus-10'])
  expect(ids({ reputation: 20 })).toEqual(['reputation-plus-10', 'reputation-plus-20'])
  expect(ids({ reputation: -20 })).toEqual(['reputation-minus-10', 'reputation-minus-20'])
})

it('counts achievements: five of one, or both of a pair', () => {
  const held = (counts: Record<string, number>) => ids({ held: (key) => counts[key] ?? 0 })
  expect(held({ 'global:ancient-technology': 4, 'party:the-drakes-command': 1 })).toEqual([])
  expect(held({ 'global:ancient-technology': 5 })).toEqual(['technology'])
  expect(held({ 'party:the-drakes-command': 1, 'party:the-drakes-treasure': 1 })).toEqual(['drake'])
})
