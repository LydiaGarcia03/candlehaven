import { describe, expect, it } from 'vitest'
import type { RevealRow } from '../../db/database.ts'
import { fakeData } from '../../reveal/fixture.ts'
import { createGate } from '../../reveal/gate.ts'
import { NO_DISCOVERIES, type Discoveries } from '../../reveal/types.ts'
import { campaignScenarioRows, ORIGIN_BY_NUMBER } from './scenarios.ts'

// Made-up data only (reveal/fixture.ts).
const reveal = (id: string, origin: string): RevealRow => ({ syncId: 'x', campaignId: 'c', kind: 'scenario', contentId: id, at: 0, origin })

function rows(d: Partial<Discoveries>, reveals: RevealRow[] = []) {
  const discoveries = { ...NO_DISCOVERIES, ...d }
  return campaignScenarioRows(createGate(fakeData(), discoveries), discoveries.completedScenarios, reveals).map(
    ({ id, situation, note, manual }) => ({ id, situation, note, manual }),
  )
}

describe('campaign scenario list', () => {
  it('starts with the first scenario, open to play', () => {
    expect(rows({})).toEqual([{ id: '1', situation: 'open', note: 'Cenário inicial', manual: false }])
  })

  it('says where each came from, and which can be undone', () => {
    const list = rows({ completedScenarios: ['1'], reveals: [{ kind: 'scenario', id: '3' }] }, [reveal('3', ORIGIN_BY_NUMBER)])
    expect(list).toEqual([
      { id: '1', situation: 'won', note: 'Vencido', manual: false },
      { id: '2', situation: 'open', note: 'Liberado pelo cenário 1', manual: false },
      { id: '3', situation: 'open', note: 'Liberado pelo número', manual: true },
    ])
  })

  it('names a chest as the origin by its number', () => {
    const list = rows({ reveals: [{ kind: 'scenario', id: '3' }] }, [reveal('3', 'chest:8')])
    expect(list.find((r) => r.id === '3')?.note).toBe('Liberado pelo baú 8')
  })
})
