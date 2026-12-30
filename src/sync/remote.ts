/**
 * Shared campaigns on Firestore (docs/compartilhamento.md). Loaded only by whoever shares: screens go through
 * client.ts. Every function takes the connection, so the tests run them against the emulator.
 */
import {
  collection,
  deleteField,
  doc,
  FieldPath,
  getDoc,
  getDocs,
  increment,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type DocumentReference,
  type Firestore,
  type QueryDocumentSnapshot,
  type Timestamp,
} from 'firebase/firestore'
import { liveQuery } from 'dexie'
import { SHARE_SCHEMA } from '../config/firebase.ts'
import type { CandlehavenDb, OutboxRow, ShareRow } from '../db/database.ts'
import { newId } from '../db/reveal-ids.ts'
import { confirmBatch, endShare, joinShare, markShareEnded, nextBatch, receive, startShare, updateShare, type RemoteEntity } from '../db/sync-store.ts'
import type { Claim, ClaimStep, EndingVote, Invite, InviteRole, Member, ShareStatus } from './types.ts'

export interface Connection {
  fs: Firestore
  uid: string
  db: CandlehavenDb
}

const campaignDoc = (fs: Firestore, id: string) => doc(fs, 'campaigns', id)
const memberDoc = (fs: Firestore, id: string, uid: string) => doc(fs, 'campaigns', id, 'members', uid)
const inviteDoc = (fs: Firestore, id: string) => doc(fs, 'invites', id)

/** 128 random bits: an invite cannot be guessed. */
function newInviteId(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('')
}

export const errorCode = (error: unknown) => (typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : '')
const denied = (error: unknown) => errorCode(error) === 'permission-denied'

// ------------------------------------------------------------------ owner

async function createInvite(fs: Firestore, remoteId: string, campaignName: string, role: InviteRole): Promise<string> {
  const id = newInviteId()
  await setDoc(inviteDoc(fs, id), { campaignId: remoteId, campaignName, role, revoked: false })
  return id
}

const nameOf = (name: string) => name.trim().slice(0, 80) || 'Campanha'

/** Creates the shared campaign and its two invites. The content goes next, through startSync. */
export async function shareCampaign({ fs, uid, db }: Connection, campaignId: string, memberName: string): Promise<void> {
  const campaign = await db.campaigns.get(campaignId)
  if (!campaign) throw new Error('Campanha não encontrada')
  const remoteId = newId()
  const name = nameOf(campaign.name)
  await setDoc(campaignDoc(fs, remoteId), { ownerUid: uid, name, schemaVersion: SHARE_SCHEMA, sourceId: campaignId })
  await setDoc(memberDoc(fs, remoteId, uid), { name: memberName, role: 'owner', joinedAt: serverTimestamp(), seenAt: serverTimestamp() })
  const viewer = await createInvite(fs, remoteId, name, 'viewer')
  const player = await createInvite(fs, remoteId, name, 'player')
  await startShare({ campaignId, remoteId, uid, role: 'owner', memberName, invites: { viewer, player }, oldInvites: [] }, db)
}

/** Removes someone, and changes the invite they came with: otherwise the same link would let them back in. */
export async function removeMember({ fs, db }: Connection, share: ShareRow, member: Member): Promise<void> {
  if (member.inviteId) await updateDoc(inviteDoc(fs, member.inviteId), { revoked: true })
  await writeBatch(fs).delete(memberDoc(fs, share.remoteId, member.uid)).commit()
  const role = (Object.keys(share.invites ?? {}) as InviteRole[]).find((r) => share.invites?.[r] === member.inviteId)
  if (!role || !share.invites || !member.inviteId) return
  const campaign = await db.campaigns.get(share.campaignId)
  const fresh = await createInvite(fs, share.remoteId, nameOf(campaign?.name ?? ''), role)
  await updateShare(share.campaignId, { invites: { ...share.invites, [role]: fresh }, oldInvites: [...(share.oldInvites ?? []), member.inviteId] }, db)
}

async function deleteAll(fs: Firestore, refs: readonly DocumentReference[]): Promise<void> {
  for (let i = 0; i < refs.length; i += 200) {
    const batch = writeBatch(fs)
    for (const ref of refs.slice(i, i + 200)) batch.delete(ref)
    await batch.commit()
  }
}

/** Erases everything from the server. Everyone keeps the copy they have. If it stops halfway, calling again goes on. */
export async function stopSharing({ fs, uid, db }: Connection, share: ShareRow): Promise<void> {
  const inside = (name: string) => getDocs(collection(fs, 'campaigns', share.remoteId, name))
  await deleteAll(fs, [...Object.values(share.invites ?? {}), ...(share.oldInvites ?? [])].map((id) => inviteDoc(fs, id)))
  await updateShare(share.campaignId, { invites: undefined, oldInvites: [] }, db)
  // Others first out, so nothing new is written while it is being erased.
  const members = (await inside('members')).docs.map((d) => d.ref)
  await deleteAll(fs, members.filter((ref) => ref.id !== uid))
  await deleteAll(fs, (await inside('events')).docs.map((d) => d.ref))
  await deleteAll(fs, (await inside('entities')).docs.map((d) => d.ref))
  await writeBatch(fs).delete(memberDoc(fs, share.remoteId, uid)).delete(campaignDoc(fs, share.remoteId)).commit()
  await endShare(share.campaignId, db)
}

// ------------------------------------------------------------------ guests

/** What an invite says before entering: the campaign's name and the role. Undefined when it is not valid (any more). */
export async function readInvite({ fs }: Connection, inviteId: string): Promise<Invite | undefined> {
  try {
    const found = await getDoc(inviteDoc(fs, inviteId))
    const data = found.data()
    if (!data) return undefined
    return { id: inviteId, remoteId: String(data.campaignId), campaignName: String(data.campaignName), role: data.role === 'player' ? 'player' : 'viewer' }
  } catch (error) {
    if (denied(error)) return undefined
    throw error
  }
}

function toEntity(snapshot: QueryDocumentSnapshot): RemoteEntity {
  const data = snapshot.data()
  const at = (data.updatedAt as Timestamp | null | undefined)?.toMillis?.()
  return { id: snapshot.id, type: data.type, data: data.data, deleted: data.deleted === true, acks: data.acks ?? {}, by: String(data.updatedBy), ...(at === undefined ? {} : { at }) }
}

/** Several changes that arrive as one are nobody's in particular. */
const withoutAuthor = ({ by: _by, ...entity }: RemoteEntity): RemoteEntity => entity

/** Enters the campaign and brings all of it. Returns its ID on this device. */
export async function joinCampaign({ fs, uid, db }: Connection, invite: Invite, memberName: string): Promise<string> {
  await setDoc(memberDoc(fs, invite.remoteId, uid), { name: memberName, role: invite.role, inviteId: invite.id, joinedAt: serverTimestamp(), seenAt: serverTimestamp() })
  const campaign = (await getDoc(campaignDoc(fs, invite.remoteId))).data()
  if (!campaign) throw new Error('Campanha não encontrada')
  if (Number(campaign.schemaVersion) > SHARE_SCHEMA) throw Object.assign(new Error('Versão mais nova'), { code: 'outdated' })
  const entities = (await getDocs(collection(fs, 'campaigns', invite.remoteId, 'entities'))).docs.map((d) => withoutAuthor(toEntity(d)))
  // The owner's app sends the campaign right after creating the invite: opened too early, there is nothing yet.
  if (!entities.some((e) => e.type === 'campaign')) throw Object.assign(new Error('Ainda não chegou'), { code: 'empty' })
  const campaignId = String(campaign.sourceId)
  await joinShare({ campaignId, remoteId: invite.remoteId, uid, role: invite.role, memberName }, entities, db)
  return campaignId
}

/** Leaves. The copy on this device stays as it is. */
export async function leaveCampaign({ fs, uid, db }: Connection, share: ShareRow): Promise<void> {
  await writeBatch(fs).delete(memberDoc(fs, share.remoteId, uid)).commit()
  await endShare(share.campaignId, db)
}

// ------------------------------------------------------------------ members

export function watchMembers({ fs }: Connection, remoteId: string, onChange: (members: Member[]) => void): () => void {
  return onSnapshot(
    collection(fs, 'campaigns', remoteId, 'members'),
    (snapshot) =>
      onChange(
        snapshot.docs
          .map((d): Member & { joinedAt: number } => {
            const data = d.data({ serverTimestamps: 'estimate' })
            const at = (value: unknown) => (value as Timestamp | undefined)?.toMillis?.()
            return {
              uid: d.id,
              name: String(data.name),
              role: data.role,
              ...(typeof data.inviteId === 'string' ? { inviteId: data.inviteId } : {}),
              ...(data.seenAt ? { seenAt: at(data.seenAt) ?? 0 } : {}),
              ...(data.ending ? { ending: data.ending as EndingVote } : {}),
              joinedAt: at(data.joinedAt) ?? 0,
            }
          })
          .sort((a, b) => Number(b.role === 'owner') - Number(a.role === 'owner') || a.joinedAt - b.joinedAt),
      ),
    // Removed, or no longer shared: startSync notices it too and says so.
    () => onChange([]),
  )
}

/** Agrees to end a fight, or takes it back. On one's own record: those who only follow may write nothing else. */
export async function agreeToEnd({ fs, uid }: Connection, share: ShareRow, vote: EndingVote | undefined): Promise<void> {
  await updateDoc(memberDoc(fs, share.remoteId, uid), { ending: vote ?? deleteField(), seenAt: serverTimestamp() })
}

// ------------------------------------------------------------------ once at the table

/** After this long without the result showing up, whoever reserved it is taken as gone. */
const CLAIM_MS = 10 * 60_000
const CLAIM_TRIES = 15

/**
 * Reserves applying a fight's ending or a chest, or taking it back: the server lets only one phone through. Needs
 * internet. 'taken' when someone else did it, or is doing it.
 */
export async function claim({ fs, uid }: Connection, share: ShareRow, entity: string, step: ClaimStep): Promise<'ok' | 'taken'> {
  const ref = doc(fs, 'campaigns', share.remoteId, 'entities', entity)
  for (let i = 0; i < CLAIM_TRIES; i++) {
    const result = await runTransaction(fs, async (tx): Promise<'ok' | 'taken' | 'wait'> => {
      const data = (await tx.get(ref)).data()?.data as { applied?: unknown; busy?: Claim } | undefined
      // What was just done here may still be on its way.
      if (!data || (step === 'undo' && data.applied === undefined)) return 'wait'
      if (step === 'apply' && data.applied !== undefined) return 'taken'
      const { busy } = data
      if (busy && busy.step === step && busy.by !== uid && Date.now() - busy.at < CLAIM_MS) return 'taken'
      const mine: Claim = { by: uid, at: Date.now(), step }
      tx.update(ref, 'updatedAt', serverTimestamp(), 'updatedBy', uid, new FieldPath('data', 'busy'), mine)
      return 'ok'
    })
    if (result !== 'wait') return result
    await new Promise((resolve) => setTimeout(resolve, 300))
  }
  return 'taken'
}

// ------------------------------------------------------------------ live

/** Taps closer than this go together: the free plan counts writes. */
export const GROUP_MS = 500
const SEEN_EVERY_MS = 4 * 60_000
/** A batch without an answer for this long is stuck: Firestore keeps trying and says nothing. */
export const STALLED_MS = 15_000

/**
 * Batches handed to Firestore with no answer yet. It keeps them and goes on trying even after startSync stops, so
 * starting again must wait for the same one: handing it over twice would count every tap twice.
 */
const onTheWay = new Map<string, Promise<void>>()

function send(connection: Connection, remoteId: string, batch: OutboxRow): Promise<void> {
  const key = `${remoteId} ${connection.uid} ${batch.seq}`
  const sent = onTheWay.get(key) ?? commit(connection, remoteId, batch).finally(() => onTheWay.delete(key))
  onTheWay.set(key, sent)
  return sent
}

async function commit({ fs, uid }: Connection, remoteId: string, { changes, seq }: OutboxRow): Promise<void> {
  const batch = writeBatch(fs)
  for (const { id, type, change } of changes) {
    const ref = doc(fs, 'campaigns', remoteId, 'entities', id)
    const ack = new FieldPath('acks', uid)
    if (change.kind === 'put') {
      batch.set(
        ref,
        { type, data: change.data, deleted: false, updatedAt: serverTimestamp(), updatedBy: uid, acks: { [uid]: seq } },
        { mergeFields: ['type', 'data', 'deleted', 'updatedAt', 'updatedBy', ack] },
      )
      continue
    }
    const fields: unknown[] = [ack, seq]
    if (change.kind === 'remove') fields.push('deleted', true)
    else {
      for (const op of change.ops) {
        fields.push(new FieldPath('data', ...op.path), op.op === 'inc' ? increment(op.by) : op.op === 'delete' ? deleteField() : op.value)
      }
    }
    batch.update(ref, 'updatedAt', serverTimestamp(), 'updatedBy', uid, ...fields)
  }
  await batch.commit()
}

/**
 * Keeps the campaign up to date both ways while it is on the screen. Returns how to stop.
 * Nothing is sent before the first answer from the server: it says whether the last batch had already arrived.
 */
export function startSync(connection: Connection, share: ShareRow, onStatus: (status: ShareStatus) => void, onStalled: (stalled: boolean) => void = () => undefined): () => void {
  const { fs, uid, db } = connection
  const { campaignId, remoteId } = share
  let stopped = false
  let ready = false
  let wasLive = false
  let sending = false
  let again = false
  let timer: ReturnType<typeof setTimeout> | undefined
  let patience: ReturnType<typeof setTimeout> | undefined
  let queue = Promise.resolve()
  const stops: (() => void)[] = []

  const stop = () => {
    stopped = true
    clearTimeout(timer)
    clearTimeout(patience)
    for (const s of stops.splice(0)) s()
  }
  // Removed, or the owner stopped sharing. The copy stays, and the screen says why it is still.
  const out = () => {
    if (stopped || share.role === 'owner') return
    stop()
    void markShareEnded(campaignId, db)
    onStatus('ended')
  }
  const fail = (error: unknown) => {
    if (stopped) return
    if (denied(error) && share.role !== 'owner') {
      out()
      return
    }
    console.error('Compartilhar:', error)
    onStatus('error')
  }

  const pump = async () => {
    if (!ready || stopped) return
    if (sending) {
      again = true
      return
    }
    sending = true
    try {
      for (;;) {
        again = false
        const batch = stopped ? undefined : await nextBatch(campaignId, db)
        if (batch) {
          clearTimeout(patience)
          patience = setTimeout(() => onStalled(true), STALLED_MS)
          await send(connection, remoteId, batch)
          clearTimeout(patience)
          await confirmBatch(campaignId, batch.seq, db)
          if (!stopped) onStalled(false)
        } else if (!again) break
      }
    } catch (error) {
      clearTimeout(patience)
      fail(error)
    } finally {
      sending = false
    }
  }
  const soon = () => {
    clearTimeout(timer)
    timer = setTimeout(() => void pump(), GROUP_MS)
  }

  const listen = () => {
    stops.push(
      onSnapshot(
        collection(fs, 'campaigns', remoteId, 'entities'),
        { includeMetadataChanges: true },
        (snapshot) => {
          // Our own writes come back here before the server has them: only the confirmed ones count.
          const news = snapshot
            .docChanges({ includeMetadataChanges: true })
            .filter((c) => c.type !== 'removed' && !c.doc.metadata.hasPendingWrites && !c.doc.metadata.fromCache)
            .map((c) => (wasLive ? toEntity(c.doc) : withoutAuthor(toEntity(c.doc))))
          const live = !snapshot.metadata.fromCache
          wasLive = live
          queue = queue
            .then(async () => {
              if (stopped) return
              if (news.length > 0) await receive(campaignId, news, db)
              onStatus(live ? 'live' : 'offline')
              if (live && !ready) {
                ready = true
                soon()
              }
            })
            .catch(fail)
        },
        fail,
      ),
    )
    // Removed: the server does not cut whoever is already listening, but this record disappears.
    stops.push(
      onSnapshot(
        memberDoc(fs, remoteId, uid),
        (snapshot) => {
          if (!snapshot.exists() && !snapshot.metadata.fromCache) out()
        },
        fail,
      ),
    )
    // Any change of this campaign on this device.
    const changes = liveQuery(async () => {
      const of = { campaignId }
      await db.campaigns.get(campaignId)
      for (const table of [db.characters, db.reveals, db.scenarioProgress, db.runs]) await table.where(of).toArray()
      return Date.now()
    }).subscribe({ next: soon, error: fail })
    stops.push(() => changes.unsubscribe())
    const seen = () => {
      if (globalThis.document?.visibilityState === 'hidden') return
      updateDoc(memberDoc(fs, remoteId, uid), { seenAt: serverTimestamp() }).catch(() => undefined)
    }
    seen()
    const beat = setInterval(seen, SEEN_EVERY_MS)
    stops.push(() => clearInterval(beat))
  }

  onStatus('connecting')
  // Follows the campaign record first: a newer app may have changed what the records look like.
  let listening = false
  stops.push(
    onSnapshot(
      campaignDoc(fs, remoteId),
      (snapshot) => {
        const version = Number(snapshot.data()?.schemaVersion ?? 0)
        if (version > SHARE_SCHEMA) {
          stop()
          onStatus('outdated')
        } else if (snapshot.exists() && !listening) {
          listening = true
          listen()
        } else if (snapshot.metadata.fromCache && !listening) onStatus('offline')
      },
      fail,
    ),
  )
  return stop
}
