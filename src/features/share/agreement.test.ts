import { expect, it } from 'vitest'
import type { EndingVote, Member } from '../../sync/types.ts'
import { endingAgreement, HERE_MS } from './agreement.ts'

const NOW = 1_000_000_000
const person = (uid: string, ending?: EndingVote, seenAt = NOW - 1000): Member => ({ uid, name: uid, role: 'player', seenAt, ...(ending ? { ending } : {}) })
const vote = (over: Partial<EndingVote> = {}): EndingVote => ({ fight: 'f:0', outcome: 'victory', by: 'teo', ...over })
const count = (members: Member[], uid = 'teo') => {
  const a = endingAgreement(members, 'f:0', uid, NOW)
  return a && [a.outcome, a.agreed.map((m) => m.uid), a.missing.map((m) => m.uid)]
}

it('counts who agreed and who is here and did not', () => {
  expect(count([person('ana'), person('teo')])).toBeUndefined()
  expect(count([person('ana'), person('teo', vote()), person('bia', vote())])).toEqual(['victory', ['teo', 'bia'], ['ana']])
})

it('does not wait for whoever left, but keeps what they said', () => {
  const gone = NOW - HERE_MS
  expect(count([person('ana', undefined, gone), person('teo', vote()), person('bia', vote(), gone)])).toEqual(['victory', ['teo', 'bia'], []])
  // This device is here, whatever the server last heard.
  expect(count([person('ana', undefined, gone), person('teo', vote())], 'ana')).toEqual(['victory', ['teo'], ['ana']])
})

it('forgets the fight before, and goes with the result more people want', () => {
  expect(count([person('ana'), person('teo', vote({ fight: 'f:1' }))])).toBeUndefined()
  const defeat = vote({ outcome: 'defeat', by: 'bia' })
  expect(count([person('ana', defeat), person('teo', vote()), person('bia', defeat)])).toEqual(['defeat', ['ana', 'bia'], ['teo']])
})
