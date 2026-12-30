import { readFileSync } from 'node:fs'
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { collection, deleteDoc, deleteField, doc, getDoc, getDocs, increment, serverTimestamp, setDoc, Timestamp, updateDoc } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'

/** Each rule: what it allows and what it denies. Made-up data only. */
let env: RulesTestEnvironment
const PLAYER_INVITE = 'p'.repeat(32)
const VIEWER_INVITE = 'v'.repeat(32)
const REVOKED_INVITE = 'r'.repeat(32)
const OTHER_INVITE = 'o'.repeat(32)
const past = Timestamp.fromMillis(1_700_000_000_000)

beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-candlehaven', firestore: { rules: readFileSync('firestore.rules', 'utf8') } })
})
afterAll(() => env.cleanup())

/** Campaign `c` with one of each role, and campaign `other` of someone else. */
beforeEach(async () => {
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore()
    const put = (path: string, data: object) => setDoc(doc(db, path), data)
    await put('campaigns/c', { ownerUid: 'owner', name: 'Mesa', schemaVersion: 1, sourceId: 's' })
    await put('campaigns/other', { ownerUid: 'stranger', name: 'Outra', schemaVersion: 1, sourceId: 's' })
    await put('campaigns/c/members/owner', { name: 'Ana', role: 'owner', joinedAt: past })
    await put('campaigns/c/members/player', { name: 'Bia', role: 'player', inviteId: PLAYER_INVITE, joinedAt: past })
    await put('campaigns/c/members/viewer', { name: 'Caio', role: 'viewer', inviteId: VIEWER_INVITE, joinedAt: past })
    await put('campaigns/other/members/stranger', { name: 'X', role: 'owner', joinedAt: past })
    await put('campaigns/c/entities/campaign', { type: 'campaign', data: { reputation: 0 }, deleted: false, updatedAt: past, updatedBy: 'owner', acks: { owner: 1 } })
    await put('campaigns/c/events/e', { kind: 'door', refs: {}, createdAt: past, by: 'owner' })
    await put(`invites/${PLAYER_INVITE}`, { campaignId: 'c', campaignName: 'Mesa', role: 'player', revoked: false })
    await put(`invites/${VIEWER_INVITE}`, { campaignId: 'c', campaignName: 'Mesa', role: 'viewer', revoked: false })
    await put(`invites/${REVOKED_INVITE}`, { campaignId: 'c', campaignName: 'Mesa', role: 'player', revoked: true })
    await put(`invites/${OTHER_INVITE}`, { campaignId: 'other', campaignName: 'Outra', role: 'player', revoked: false })
  })
})

const as = (uid: string) => env.authenticatedContext(uid).firestore()
const nobody = () => env.unauthenticatedContext().firestore()

describe('without a login', () => {
  it('reads and writes nothing', async () => {
    await assertFails(getDoc(doc(nobody(), 'campaigns/c')))
    await assertFails(getDoc(doc(nobody(), `invites/${PLAYER_INVITE}`)))
    await assertFails(setDoc(doc(nobody(), 'campaigns/new'), { ownerUid: 'x', name: 'Mesa', schemaVersion: 1, sourceId: 's' }))
  })
})

describe('anything outside the known collections', () => {
  it('is denied even to the owner', async () => {
    await assertFails(getDoc(doc(as('owner'), 'others/x')))
    await assertFails(setDoc(doc(as('owner'), 'campaigns/c/others/x'), { a: 1 }))
  })
})

describe('campaigns', () => {
  it('are read by members only, one at a time', async () => {
    for (const uid of ['owner', 'player', 'viewer']) await assertSucceeds(getDoc(doc(as(uid), 'campaigns/c')))
    await assertFails(getDoc(doc(as('stranger'), 'campaigns/c')))
    await assertFails(getDocs(collection(as('owner'), 'campaigns')))
  })

  it('are created only in one’s own name', async () => {
    await assertSucceeds(setDoc(doc(as('new'), 'campaigns/n1'), { ownerUid: 'new', name: 'Mesa', schemaVersion: 1, sourceId: 's' }))
    await assertFails(setDoc(doc(as('new'), 'campaigns/n2'), { ownerUid: 'owner', name: 'Mesa', schemaVersion: 1, sourceId: 's' }))
    await assertFails(setDoc(doc(as('new'), 'campaigns/n3'), { ownerUid: 'new', name: 'Mesa', schemaVersion: 1, sourceId: 's', extra: true }))
  })

  it('are renamed by whoever plays, never change owner nor go back a version', async () => {
    await assertSucceeds(updateDoc(doc(as('player'), 'campaigns/c'), { name: 'Outra mesa', schemaVersion: 2 }))
    await assertFails(updateDoc(doc(as('player'), 'campaigns/c'), { schemaVersion: 1 }))
    await assertFails(updateDoc(doc(as('viewer'), 'campaigns/c'), { name: 'Minha' }))
    await assertFails(updateDoc(doc(as('player'), 'campaigns/c'), { ownerUid: 'player' }))
  })

  it('are deleted by the owner only', async () => {
    await assertFails(deleteDoc(doc(as('player'), 'campaigns/c')))
    await assertSucceeds(deleteDoc(doc(as('owner'), 'campaigns/c')))
  })
})

describe('invites', () => {
  it('are read by whoever has the link, and never listed', async () => {
    await assertSucceeds(getDoc(doc(as('new'), `invites/${PLAYER_INVITE}`)))
    await assertFails(getDocs(collection(as('new'), 'invites')))
    await assertFails(getDocs(collection(as('owner'), 'invites')))
  })

  it('once revoked look the same as one that never existed', async () => {
    await assertFails(getDoc(doc(as('new'), `invites/${REVOKED_INVITE}`)))
    await assertFails(getDoc(doc(as('new'), `invites/${'z'.repeat(32)}`)))
    await assertSucceeds(getDoc(doc(as('owner'), `invites/${REVOKED_INVITE}`)))
  })

  it('are created by the owner, for a player or a viewer, with an ID that cannot be guessed', async () => {
    const invite = { campaignId: 'c', campaignName: 'Mesa', role: 'viewer', revoked: false }
    await assertSucceeds(setDoc(doc(as('owner'), `invites/${'a'.repeat(32)}`), invite))
    await assertFails(setDoc(doc(as('owner'), 'invites/short'), invite))
    await assertFails(setDoc(doc(as('owner'), `invites/${'b'.repeat(32)}`), { ...invite, role: 'owner' }))
    await assertFails(setDoc(doc(as('player'), `invites/${'d'.repeat(32)}`), invite))
    await assertFails(setDoc(doc(as('owner'), `invites/${'e'.repeat(32)}`), { ...invite, campaignId: 'other' }))
  })

  it('are revoked by the owner, for good', async () => {
    await assertFails(updateDoc(doc(as('player'), `invites/${PLAYER_INVITE}`), { revoked: true }))
    await assertSucceeds(updateDoc(doc(as('owner'), `invites/${PLAYER_INVITE}`), { revoked: true }))
    await assertFails(updateDoc(doc(as('owner'), `invites/${PLAYER_INVITE}`), { revoked: false }))
    await assertFails(updateDoc(doc(as('owner'), `invites/${VIEWER_INVITE}`), { role: 'player' }))
  })

  it('are deleted by the owner only', async () => {
    await assertFails(deleteDoc(doc(as('viewer'), `invites/${VIEWER_INVITE}`)))
    await assertSucceeds(deleteDoc(doc(as('owner'), `invites/${VIEWER_INVITE}`)))
  })
})

describe('members', () => {
  const join = (uid: string, over: object = {}, id = uid) =>
    setDoc(doc(as(uid), `campaigns/c/members/${id}`), { name: 'Novo', role: 'player', inviteId: PLAYER_INVITE, joinedAt: serverTimestamp(), ...over })

  it('are read by members only', async () => {
    await assertSucceeds(getDocs(collection(as('viewer'), 'campaigns/c/members')))
    await assertFails(getDocs(collection(as('new'), 'campaigns/c/members')))
    // Asking only about oneself is fine, and says nothing about the others.
    await assertSucceeds(getDoc(doc(as('new'), 'campaigns/c/members/new')))
    await assertFails(getDoc(doc(as('new'), 'campaigns/c/members/owner')))
  })

  it('enter with a valid invite of this campaign', async () => {
    await assertSucceeds(join('new'))
    await assertSucceeds(join('new2', { role: 'viewer', inviteId: VIEWER_INVITE }))
  })

  it('do not enter without one, nor with more than it gives', async () => {
    await assertFails(join('new', { inviteId: REVOKED_INVITE }))
    await assertFails(join('new', { inviteId: OTHER_INVITE }))
    await assertFails(join('new', { inviteId: 'z'.repeat(32) }))
    await assertFails(join('new', { inviteId: VIEWER_INVITE }))
    await assertFails(join('new', { role: 'owner' }))
    await assertFails(setDoc(doc(as('new'), 'campaigns/c/members/new'), { name: 'Novo', role: 'player', joinedAt: serverTimestamp() }))
  })

  it('are not created for someone else, nor with extra fields or a false date', async () => {
    await assertFails(join('new', {}, 'another'))
    await assertFails(join('new', { extra: 1 }))
    await assertFails(join('new', { joinedAt: past }))
    await assertFails(join('new', { name: 'x'.repeat(41) }))
  })

  it('include the owner of a new campaign, and nobody else as owner', async () => {
    await assertSucceeds(setDoc(doc(as('new'), 'campaigns/n'), { ownerUid: 'new', name: 'Mesa', schemaVersion: 1, sourceId: 's' }))
    await assertSucceeds(setDoc(doc(as('new'), 'campaigns/n/members/new'), { name: 'Novo', role: 'owner', joinedAt: serverTimestamp() }))
    await assertFails(setDoc(doc(as('player'), 'campaigns/n/members/player'), { name: 'Bia', role: 'owner', joinedAt: serverTimestamp() }))
  })

  it('change their own name and last visit, not their role', async () => {
    await assertSucceeds(updateDoc(doc(as('viewer'), 'campaigns/c/members/viewer'), { name: 'Caio C.', seenAt: serverTimestamp() }))
    await assertFails(updateDoc(doc(as('viewer'), 'campaigns/c/members/viewer'), { role: 'player' }))
    await assertFails(updateDoc(doc(as('viewer'), 'campaigns/c/members/player'), { name: 'Outro' }))
  })

  it('agree to end a fight for themselves only, even when they just follow', async () => {
    const ending = { fight: 'run:0', outcome: 'victory', by: 'player' }
    const seenAt = serverTimestamp()
    const mine = doc(as('viewer'), 'campaigns/c/members/viewer')
    await assertSucceeds(updateDoc(mine, { ending, seenAt }))
    await assertSucceeds(updateDoc(mine, { ending: deleteField(), seenAt }))
    await assertFails(updateDoc(doc(as('viewer'), 'campaigns/c/members/player'), { ending, seenAt }))
    await assertFails(updateDoc(doc(as('owner'), 'campaigns/c/members/player'), { ending, seenAt }))
    await assertFails(updateDoc(mine, { ending: { ...ending, outcome: 'other' }, seenAt }))
    await assertFails(updateDoc(mine, { ending: { ...ending, extra: 1 }, seenAt }))
    await assertFails(updateDoc(mine, { ending: { fight: 'run:0' }, seenAt }))
    await assertFails(updateDoc(mine, { ending: 'yes', seenAt }))
    await assertFails(updateDoc(mine, { ending, role: 'player', seenAt }))
  })

  it('may come back with another invite, taking its role', async () => {
    const mine = doc(as('viewer'), 'campaigns/c/members/viewer')
    await assertFails(updateDoc(mine, { role: 'player', inviteId: REVOKED_INVITE }))
    await assertSucceeds(updateDoc(mine, { role: 'player', inviteId: PLAYER_INVITE }))
  })

  it('have their role changed by the owner only, never to owner', async () => {
    await assertSucceeds(updateDoc(doc(as('owner'), 'campaigns/c/members/viewer'), { role: 'player' }))
    await assertFails(updateDoc(doc(as('owner'), 'campaigns/c/members/viewer'), { role: 'owner' }))
    await assertFails(updateDoc(doc(as('player'), 'campaigns/c/members/viewer'), { role: 'player' }))
  })

  it('leave by themselves or are removed by the owner, and then see nothing', async () => {
    await assertFails(deleteDoc(doc(as('player'), 'campaigns/c/members/viewer')))
    await assertSucceeds(deleteDoc(doc(as('viewer'), 'campaigns/c/members/viewer')))
    await assertSucceeds(deleteDoc(doc(as('owner'), 'campaigns/c/members/player')))
    await assertFails(getDoc(doc(as('player'), 'campaigns/c/entities/campaign')))
    await assertFails(updateDoc(doc(as('player'), 'campaigns/c'), { name: 'Volta' }))
  })

  it('once removed do not come back with the revoked invite', async () => {
    await assertSucceeds(updateDoc(doc(as('owner'), `invites/${PLAYER_INVITE}`), { revoked: true }))
    await assertSucceeds(deleteDoc(doc(as('owner'), 'campaigns/c/members/player')))
    await assertFails(join('player'))
  })
})

describe('entities', () => {
  const entity = (uid: string, over: object = {}) => ({ type: 'character', data: { gold: 5 }, deleted: false, updatedAt: serverTimestamp(), updatedBy: uid, acks: { [uid]: 1 }, ...over })
  const put = (uid: string, over: object = {}) => setDoc(doc(as(uid), 'campaigns/c/entities/character_x'), entity(uid, over))
  const patch = (uid: string, over: object = {}) =>
    updateDoc(doc(as(uid), 'campaigns/c/entities/campaign'), { 'data.reputation': increment(1), updatedAt: serverTimestamp(), updatedBy: uid, [`acks.${uid}`]: 2, ...over })

  it('are read by members only', async () => {
    await assertSucceeds(getDocs(collection(as('viewer'), 'campaigns/c/entities')))
    await assertFails(getDocs(collection(as('stranger'), 'campaigns/c/entities')))
  })

  it('are written by the owner and players, not by viewers or strangers', async () => {
    await assertSucceeds(put('owner'))
    await assertSucceeds(patch('player'))
    for (const uid of ['viewer', 'stranger']) {
      await assertFails(put(uid))
      await assertFails(patch(uid))
    }
  })

  it('never carry a personal quest', async () => {
    await assertFails(put('player', { data: { gold: 5, personalQuest: '1' } }))
    await assertFails(patch('player', { 'data.personalQuest': '1' }))
  })

  it('say who changed them and when, truthfully', async () => {
    await assertFails(put('player', { updatedBy: 'owner' }))
    await assertFails(put('player', { updatedAt: past }))
    await assertFails(put('player', { type: 'other' }))
    await assertFails(put('player', { extra: 1 }))
    await assertFails(patch('player', { type: 'run' }))
    await assertFails(patch('player', { 'acks.owner': 9 }))
  })

  it('are really erased by the owner only', async () => {
    await assertFails(deleteDoc(doc(as('player'), 'campaigns/c/entities/campaign')))
    await assertSucceeds(deleteDoc(doc(as('owner'), 'campaigns/c/entities/campaign')))
  })
})

describe('events', () => {
  const add = (uid: string, over: object = {}) => setDoc(doc(as(uid), 'campaigns/c/events/n'), { kind: 'door', refs: { room: 2 }, createdAt: serverTimestamp(), by: uid, ...over })

  it('are read by members only', async () => {
    await assertSucceeds(getDocs(collection(as('viewer'), 'campaigns/c/events')))
    await assertFails(getDocs(collection(as('stranger'), 'campaigns/c/events')))
  })

  it('are added by whoever plays, in their own name', async () => {
    await assertSucceeds(add('player'))
    await assertFails(add('viewer'))
    await assertFails(add('player', { by: 'owner' }))
    await assertFails(add('player', { createdAt: past }))
  })

  it('are never changed, and erased by the owner only', async () => {
    await assertFails(updateDoc(doc(as('owner'), 'campaigns/c/events/e'), { kind: 'x' }))
    await assertFails(deleteDoc(doc(as('player'), 'campaigns/c/events/e')))
    await assertSucceeds(deleteDoc(doc(as('owner'), 'campaigns/c/events/e')))
  })
})
