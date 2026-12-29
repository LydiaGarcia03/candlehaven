import { useLiveQuery } from 'dexie-react-hooks'
import { createContext, useContext, useMemo } from 'react'
import { followedCampaigns } from '../../db/sync-store.ts'

const NONE: ReadonlySet<string> = new Set()

/** The campaigns this device only follows. Loaded once, by the root layout, so no screen flashes a button first. */
export const FollowingContext = createContext<ReadonlySet<string>>(NONE)

/** For the root layout. Undefined while loading. */
export function useFollowedCampaigns(): ReadonlySet<string> | undefined {
  // As text, so the many changes of the sharing record do not redraw the whole app.
  const ids = useLiveQuery(async () => (await followedCampaigns()).join(' '), [])
  return useMemo(() => (ids === undefined ? undefined : new Set(ids.split(' ').filter(Boolean))), [ids])
}

/** Whether this campaign is only followed here: the same data, without anything that changes it. */
export function useFollowing(campaignId: string | undefined): boolean {
  const followed = useContext(FollowingContext)
  return campaignId !== undefined && followed.has(campaignId)
}
