import { expect, it } from 'vitest'
import { roadEvent } from './city.ts'

it('a road event comes before a new scenario, unless it is the same or linked to the last', () => {
  expect(roadEvent({ played: false, last: undefined, next: '1', linked: false })).toBe('none')
  expect(roadEvent({ played: true, last: '1', next: '1', linked: false })).toBe('same')
  expect(roadEvent({ played: true, last: '1', next: '2', linked: true })).toBe('linked')
  expect(roadEvent({ played: true, last: '1', next: '3', linked: false })).toBe('needed')
  // Played before the app kept the last scenario: it asks, and the table may skip.
  expect(roadEvent({ played: true, last: undefined, next: '3', linked: false })).toBe('needed')
})
