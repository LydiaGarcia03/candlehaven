import type { ShareFailure } from '../../sync/client.ts'
import type { Role, ShareStatus } from '../../sync/types.ts'

export const FAILURE: Record<ShareFailure, string> = {
  offline: 'Sem resposta da internet. Confira a conexão e tente de novo.',
  outdated: 'Esta campanha usa uma versão mais nova do app. Atualize e tente de novo.',
  empty: 'A campanha ainda está sendo enviada. Espere um pouco e tente de novo.',
  failed: 'Não deu certo. Tente de novo daqui a pouco.',
}

export const STATUS: Record<ShareStatus, string> = {
  connecting: 'Conectando',
  live: 'Ao vivo',
  offline: 'Sem internet',
  ended: 'Parada',
  outdated: 'Atualize o app',
  error: 'Com problema',
}

export const ROLE_LINE: Record<Role, string> = { owner: 'Criou a campanha', player: 'Joga junto', viewer: 'Só acompanha' }

const DAY = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long' })
const TIME = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' })

export const timeOf = (at: number) => TIME.format(at)

/** For whoever follows without internet. */
export const seenAtLine = (liveAt: number | undefined) =>
  liveAt === undefined ? 'Sem internet. Esta é a última versão que chegou.' : `Sem internet. Visto às ${TIME.format(liveAt)}.`

/** The app says "here" every 4 minutes while open. */
export function seenLine(seenAt: number | undefined, now = Date.now()): string {
  if (seenAt === undefined) return 'Ainda não abriu'
  if (now - seenAt < 5 * 60_000) return 'Aqui agora'
  const sameDay = new Date(seenAt).toDateString() === new Date(now).toDateString()
  return sameDay ? `Visto às ${TIME.format(seenAt)}` : `Visto em ${DAY.format(seenAt)}`
}

export const inviteLink = (inviteId: string) => `${globalThis.location.origin}${import.meta.env.BASE_URL}#/convite/${inviteId}`

/** The invite in a pasted text: the link, a message with it, or only the code. */
export const readInviteId = (text: string): string | undefined => /(?:^|convite\/)([0-9a-f]{32})(?![0-9a-f])/.exec(text.trim())?.[1]
