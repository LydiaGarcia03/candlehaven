/** Ending a shared fight: who has to agree, and who already did. Pure. */
import type { EndingVote, Member } from '../../sync/types.ts'

/** The app says "here" every 4 minutes while open: after 5 the person left. */
export const HERE_MS = 5 * 60_000

export const isHere = (m: Member, now: number) => m.seenAt !== undefined && now - m.seenAt < HERE_MS

export interface Agreement {
  /** Who asked, and with which result. */
  by: string
  outcome: EndingVote['outcome']
  agreed: Member[]
  /** With the app open, and not agreed yet. Whoever is on this device is always here. */
  missing: Member[]
}

/** Undefined while nobody asked. If two people asked for different results, the one with more people counts. */
export function endingAgreement(members: readonly Member[], fight: string, uid: string, now: number): Agreement | undefined {
  const asked = new Map<string, Member[]>()
  for (const m of members) {
    if (m.ending?.fight !== fight) continue
    const key = `${m.ending.by}:${m.ending.outcome}`
    asked.set(key, [...(asked.get(key) ?? []), m])
  }
  const [most] = [...asked].sort(([a, x], [b, y]) => y.length - x.length || a.localeCompare(b))
  const vote = most?.[1][0]?.ending
  if (!most || !vote) return undefined
  const agreed = most[1]
  return { by: vote.by, outcome: vote.outcome, agreed, missing: members.filter((m) => !agreed.includes(m) && (m.uid === uid || isHere(m, now))) }
}
