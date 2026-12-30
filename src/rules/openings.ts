/** Boxes and envelopes the table is told to open (docs/regras.md, "Caixas e envelopes"). Shown only once the condition is met. */
import { DONATIONS_GOAL } from './city.ts'

export interface OpeningTarget {
  kind: 'class' | 'envelope'
  /** The box's class ID, or the envelope's letter. */
  id: string
}

export type OpeningReason = { type: 'technology' | 'drake' | 'donations' } | { type: 'reputation'; value: number } | { type: 'scenario'; id: string } | { type: 'retirement'; name: string }

export interface Opening {
  /** The same on every device: it names the condition, and is done once per campaign. */
  id: string
  reason: OpeningReason
  /** Absent when the condition only adds cards to the event decks. */
  target?: OpeningTarget
  /** Opened before for another reason: a random item design and a random side scenario instead. */
  already: boolean
  /** Event cards to add, as `city-75`. */
  events: string[]
  /** An achievement that comes with it, as `global:<id>`. */
  achievement?: string
}

/** Someone who retired, and what their quest told to open. */
export interface Retired {
  id: string
  name: string
  target: OpeningTarget
}

export const retirementOpeningId = (characterId: string) => `retirement-${characterId}`

export interface OpeningFacts {
  donations: number
  reputation: number
  /** How many of an achievement the campaign holds, by `global:<id>` or `party:<id>`. */
  held: (achievement: string) => number
}

const TECHNOLOGY = 'global:ancient-technology'

/** The conditions of the rulebook, p. 49, already met. */
export function tableOpenings({ donations, reputation, held }: OpeningFacts): Omit<Opening, 'already'>[] {
  const all: (Omit<Opening, 'already'> & { met: boolean })[] = [
    { id: 'technology', met: held(TECHNOLOGY) >= 5, reason: { type: 'technology' }, target: { kind: 'envelope', id: 'A' }, events: [] },
    {
      id: 'drake',
      met: held('party:the-drakes-command') > 0 && held('party:the-drakes-treasure') > 0,
      reason: { type: 'drake' },
      events: ['city-75', 'road-66'],
      achievement: 'global:the-drake-aided',
    },
    { id: 'donations', met: donations >= DONATIONS_GOAL, reason: { type: 'donations' }, target: { kind: 'envelope', id: 'B' }, events: [] },
    { id: 'reputation-plus-10', met: reputation >= 10, reason: { type: 'reputation', value: 10 }, target: { kind: 'class', id: 'sun' }, events: [] },
    { id: 'reputation-plus-20', met: reputation >= 20, reason: { type: 'reputation', value: 20 }, events: ['city-76', 'road-67'] },
    { id: 'reputation-minus-10', met: reputation <= -10, reason: { type: 'reputation', value: -10 }, target: { kind: 'class', id: 'eclipse' }, events: [] },
    { id: 'reputation-minus-20', met: reputation <= -20, reason: { type: 'reputation', value: -20 }, events: ['city-77', 'road-68'] },
  ]
  return all.filter((o) => o.met).map(({ met: _met, ...opening }) => opening)
}
