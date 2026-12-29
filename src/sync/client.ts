/**
 * Sharing, for the screens. Firebase is loaded on the first call and not before: whoever does not share never loads it.
 */
import { useSyncExternalStore } from 'react'
import type { ShareRow } from '../db/database.ts'
import { markShareEnded } from '../db/sync-store.ts'
import type { Invite, Member, ShareStatus } from './types.ts'

const load = async () => {
  const [remote, { connect }] = await Promise.all([import('./remote.ts'), import('./connection.ts')])
  return { remote, connection: await connect() }
}
type Loaded = Awaited<ReturnType<typeof load>>

export type ShareFailure = 'offline' | 'outdated' | 'empty' | 'failed'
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
}

let current: LiveStatus = { campaignId: undefined, status: 'connecting', liveAt: undefined }
const watchers = new Set<() => void>()
function set(next: LiveStatus) {
  if (next.campaignId === current.campaignId && next.status === current.status) return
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
    set({ campaignId, status, liveAt })
  }
  const offline = () => show('offline')
  globalThis.addEventListener?.('offline', offline)
  show(globalThis.navigator?.onLine === false ? 'offline' : 'connecting')

  let stop: (() => void) | undefined
  const start = () => {
    stop?.()
    stop = whenLoaded(({ remote, connection }) => {
      if (connection.uid !== share.uid) {
        // The anonymous login was lost: this device is a stranger now, and enters again with an invite.
        void markShareEnded(campaignId)
        show('ended')
        return () => undefined
      }
      return remote.startSync(connection, share, show)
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
    set({ campaignId: undefined, status: 'connecting', liveAt: undefined })
  }
}
