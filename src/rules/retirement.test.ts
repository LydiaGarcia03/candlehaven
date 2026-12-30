import { expect, it } from 'vitest'
import { perksEarned } from './campaign.ts'
import { retirementsBefore } from './character.ts'

it('each character a player retired gives the next one a perk, and they add up', () => {
  const ana = { player: 'Ana' }
  expect(retirementsBefore('Ana', [])).toBe(0)
  expect(retirementsBefore('Ana', [ana, { player: 'Bia' }])).toBe(1)
  expect(retirementsBefore('Ana', [ana, { player: 'Ana', retiredBefore: 1 }])).toBe(2)
  // Two retired before the campaign was in the app, and one after.
  expect(retirementsBefore('Ana', [{ player: 'Ana', retiredBefore: 2 }])).toBe(3)
  // Nobody typed a name: they are not all the same person.
  expect(retirementsBefore('', [{ player: '' }])).toBe(0)
  expect(perksEarned(1, 0, 2)).toBe(2)
})
