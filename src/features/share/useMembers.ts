import { useEffect, useState } from 'react'
import { watchMembers } from '../../sync/client.ts'
import type { Member } from '../../sync/types.ts'

/** Who is in the shared campaign, live. Undefined until the first answer. */
export function useMembers(remoteId: string | undefined): Member[] | undefined {
  const [members, setMembers] = useState<Member[]>()
  useEffect(() => (remoteId === undefined ? undefined : watchMembers(remoteId, setMembers)), [remoteId])
  return members
}
