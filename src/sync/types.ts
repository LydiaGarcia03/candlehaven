/** What the screens know about sharing. No Firebase here. */
export type InviteRole = 'player' | 'viewer'
export type Role = 'owner' | InviteRole

export interface Invite {
  id: string
  /** The campaign's ID on the server. */
  remoteId: string
  campaignName: string
  role: InviteRole
}

export interface Member {
  uid: string
  name: string
  role: Role
  inviteId?: string
  /** When they last had the campaign open. */
  seenAt?: number
  /** Agreed to end a fight. */
  ending?: EndingVote
}

/** One person agreeing to end a fight, with the result asked for. */
export interface EndingVote {
  /** The fight and how many times it was ended before: going back to it starts the count again. */
  fight: string
  outcome: 'victory' | 'defeat'
  /** The login of who asked. */
  by: string
}

/** Applying something once at the table, or taking it back. */
export type ClaimStep = 'apply' | 'undo'

/** Who reserved it, so two phones never do it at the same time. */
export interface Claim {
  by: string
  at: number
  step: ClaimStep
}

/**
 * `ended`: removed, or no longer shared. `outdated`: someone uses a newer app, so this one stops writing.
 * `error`: the server refused something.
 */
export type ShareStatus = 'connecting' | 'live' | 'offline' | 'ended' | 'outdated' | 'error'
