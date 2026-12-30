/**
 * Sharing, for the screens. Firebase is loaded on the first call and not before: whoever does not share never loads it.
 */
import { useSyncExternalStore } from 'react'
import type { ShareRow } from '../db/database.ts'
import { markShareEnded } from '../db/sync-store.ts'
import type { ClaimStep, EndingVote, Invite, Member, ShareStatus } from './types.ts'

let watching = false
const load = async () => {
  const [remote, { connect, watchQuota }] = await Promise.all([import('./remote.ts'), import('./connection.ts')])
  if (!watching) watchQuota(() => set({ ...current, quota: true }))
  watching = true
  return { remote, connection: await connect() }
}
type Loaded = Awaited<ReturnType<typeof load>>

export type ShareFailure = 'offline' | 'outdated' | 'empty' | 'quota' | 'failed'
export type ShareResult<T> = { ok: true; value: T } | { ok: false; reason: ShareFailure }

const PATIENCE_MS = 20_000

/** One action at the server. Firestore waits forever without internet: here it gives up and says why. */
async function attempt<T>(work: (loaded: Loaded) => Promise<T>): Promise<ShareResult<T>> {
  if (globalThis.navigator?.onLine === false) return { ok: false, reason: 'offline' }
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(Object.assign(new Error('Sem resposta'), { code: 'unavailable' })), PATIENCE_MS)
  })
  try {
    return { ok: true, value: await Promise.race([load().then(work), late]) }
  } catch (error) {
    const code = typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : ''
    if (code === 'outdated' || code === 'empty') return { ok: false, reason: code }
    if (code === 'resource-exhausted') return { ok: false, reason: 'quota' }
    if (code === 'unavailable' || code === 'auth/network-request-failed') return { ok: false, reason: 'offline' }
    console.error('Compartilhar:', error)
    return { ok: false, reason: 'failed' }
  } finally {
    clearTimeout(timer)
  }
}

export const shareCampaign = (campaignId: string, name: string) => attempt(({ remote, connection }) => remote.shareCampaign(connection, campaignId, name))
export const readInvite = (inviteId: string) => attempt(({ remote, connection }) => remote.readInvite(connection, inviteId))
export const joinCampaign = (invite: Invite, name: string) => attempt(({ remote, connection }) => remote.joinCampaign(connection, invite, name))
export const removeMember = (share: ShareRow, member: Member) => attempt(({ remote, connection }) => remote.removeMember(connection, share, member))
export const leaveCampaign = (share: ShareRow) => attempt(({ remote, connection }) => remote.leaveCampaign(connection, share))
export const stopSharing = (share: ShareRow) => attempt(({ remote, connection }) => remote.stopSharing(connection, share))
export const claim = (share: ShareRow, entity: string, step: ClaimStep) => attempt(({ remote, connection }) => remote.claim(connection, share, entity, step))

export const agreeToEnd = (share: ShareRow, vote: EndingVote | undefined) => attempt(({ remote, connection }) => remote.agreeToEnd(connection, share, vote))

/** Runs `start` once Firebase is loaded, unless it was cancelled before. */
function whenLoaded(start: (loaded: Loaded) => () => void, onError: () => void): () => void {
  let cancelled = false
  let stop: (() => void) | undefined
  load().then(
    (loaded) => {
      if (!cancelled) stop = start(loaded)
    },
    () => {
      if (!cancelled) onError()
    },
  )
  return () => {
    cancelled = true
    stop?.()
  }
}

export const watchMembers = (remoteId: string, onChange: (members: Member[]) => void) =>
  whenLoaded(
    ({ remote, connection }) => remote.watchMembers(connection, remoteId, onChange),
    () => undefined,
  )

// ------------------------------------------------------------------ status

export interface LiveStatus {
  campaignId: string | undefined
  status: ShareStatus
  /** Last time it was live. */
  liveAt: number | undefined
  /** What was changed here is not getting to the server. */
  stalled: boolean
  /** The day's free quota is over. */
  quota: boolean
}

const NOTHING: LiveStatus = { campaignId: undefined, status: 'connecting', liveAt: undefined, stalled: false, quota: false }

let current = NOTHING
const watchers = new Set<() => void>()
function set(next: LiveStatus) {
  const same = (['campaignId', 'status', 'stalled', 'quota'] as const).every((k) => next[k] === current[k])
  if (same) return
  current = next
  for (const w of watchers) w()
}

export const useLiveStatus = () =>
  useSyncExternalStore(
    (onChange) => {
      watchers.add(onChange)
      return () => watchers.delete(onChange)
    },
    () => current,
  )

/** Keeps this campaign up to date while it is open. Returns how to stop. */
export function startSync(share: ShareRow): () => void {
  const { campaignId } = share
  let liveAt = current.campaignId === campaignId ? current.liveAt : undefined
  let last: ShareStatus = 'connecting'
  const show = (status: ShareStatus) => {
    // Leaving "live" marks the moment: "Sem internet desde 16:38".
    if (last === 'live' || status === 'live') liveAt = Date.now()
    last = status
    // Something arrived from the server, and nothing of ours is stuck: there is quota again.
    const quota = current.quota && !(status === 'live' && !current.stalled)
    set({ campaignId, status, liveAt, stalled: current.stalled, quota })
  }
  // An answer from the server also says there is quota.
  const stall = (stalled: boolean) => set({ ...current, stalled, quota: stalled && current.quota })
  const offline = () => show('offline')
  globalThis.addEventListener?.('offline', offline)
  show(globalThis.navigator?.onLine === false ? 'offline' : 'connecting')

  let stop: (() => void) | undefined
  const start = () => {
    stop?.()
    // Counted again from here: what was stuck may have arrived meanwhile.
    set({ ...current, stalled: false })
    stop = whenLoaded(({ remote, connection }) => {
      if (connection.uid !== share.uid) {
        // The anonymous login was lost: this device is a stranger now, and enters again with an invite.
        void markShareEnded(campaignId)
        show('ended')
        return () => undefined
      }
      return remote.startSync(connection, share, show, stall)
    }, offline)
  }
  // Without internet Firebase may not even log in: try again when it is back.
  const online = () => {
    if (last !== 'live') start()
  }
  globalThis.addEventListener?.('online', online)
  start()
  return () => {
    globalThis.removeEventListener?.('offline', offline)
    globalThis.removeEventListener?.('online', online)
    stop?.()
    set(NOTHING)
  }
}
