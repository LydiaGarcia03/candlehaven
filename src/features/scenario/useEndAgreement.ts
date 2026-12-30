import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { getShare } from '../../db/sync-store.ts'
import { endScenario } from '../../rules/combat.ts'
import { agreeToEnd, useLiveStatus } from '../../sync/client.ts'
import type { EndingVote } from '../../sync/types.ts'
import { endingAgreement, isHere } from '../share/agreement.ts'
import { FAILURE } from '../share/text.ts'
import { useMembers } from '../share/useMembers.ts'
import { useCombat } from './combat-context.ts'

export const OUTCOME_WORD: Record<EndingVote['outcome'], string> = { victory: 'vitória', defeat: 'derrota' }

/** Ending this fight with the others. In a fight that is not shared, or not any more, only `shared: false`. */
export function useEndAgreement() {
  const { run, state, act } = useCombat()
  // Undefined while loading, null when it is not shared.
  const found = useLiveQuery(async () => (run.campaignId ? ((await getShare(run.campaignId)) ?? null) : null), [run.campaignId])
  const share = !found || found.ended ? undefined : found
  const members = useMembers(share?.remoteId)
  const { status } = useLiveStatus()
  const [now, setNow] = useState(Date.now)
  const [error, setError] = useState('')
  // Whoever closed the app stops counting without anything arriving.
  useEffect(() => {
    if (!share) return
    const timer = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(timer)
  }, [share])

  const uid = share?.uid ?? ''
  const at = Math.max(now, ...(members ?? []).map((m) => m.seenAt ?? 0))
  // Without this device on the list there was no answer yet.
  const known = members?.some((m) => m.uid === uid) ? members : undefined
  const fight = `${run.id}:${run.endings ?? 0}`
  const send = async (vote: EndingVote | undefined): Promise<boolean> => {
    if (!share) return false
    setError('')
    const result = await agreeToEnd(share, vote)
    if (!result.ok) setError(FAILURE[result.reason])
    return result.ok
  }
  const agreement = known && state.phase !== 'ended' ? endingAgreement(known, fight, uid, at) : undefined
  return {
    loading: found === undefined,
    shared: share !== undefined,
    role: share?.role,
    uid,
    live: status === 'live',
    members: known,
    others: known?.filter((m) => m.uid !== uid && isHere(m, at)) ?? [],
    agreement,
    error,
    ask: (outcome: EndingVote['outcome']) => send({ fight, outcome, by: uid }),
    agree: () => send(agreement && { fight, outcome: agreement.outcome, by: agreement.by }),
    withdraw: () => send(undefined),
    end: (outcome: EndingVote['outcome']) => act(outcome === 'victory' ? 'Vitória' : 'Derrota', (s) => (s.phase === 'ended' ? s : endScenario(s, outcome))),
  }
}
