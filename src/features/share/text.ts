import type { LiveStatus, ShareFailure } from '../../sync/client.ts'
import type { Role, ShareStatus } from '../../sync/types.ts'
import { HERE_MS } from './agreement.ts'

export const FAILURE: Record<ShareFailure, string> = {
  offline: 'Sem resposta da internet. Confira a conexão e tente de novo.',
  outdated: 'Esta campanha usa uma versão mais nova do app. Atualize e tente de novo.',
  empty: 'A campanha ainda está sendo enviada. Espere um pouco e tente de novo.',
  quota: 'O limite gratuito de hoje acabou. Tente de novo amanhã.',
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

/** One or two words for the candle. */
export function statusLabel({ status, stalled, quota }: LiveStatus): string {
  if (quota && status !== 'ended') return 'Limite do dia'
  return stalled && status === 'live' ? 'Envio parado' : STATUS[status]
}

export const allWell = ({ status, stalled, quota }: LiveStatus) => status === 'live' && !stalled && !quota

const DAY = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long' })
const TIME = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' })

export const timeOf = (at: number) => TIME.format(at)

/** For whoever follows without internet. */
export const seenAtLine = (liveAt: number | undefined) =>
  liveAt === undefined ? 'Sem internet. Esta é a última versão que chegou.' : `Sem internet. Visto às ${TIME.format(liveAt)}.`

/** What is wrong with the connection and what to do about it. Undefined while all is well, or still connecting. */
export function connectionNotice(live: LiveStatus, following: boolean): string | undefined {
  if (live.quota && live.status !== 'ended') {
    return following
      ? 'O limite gratuito de hoje acabou. O que a mesa fizer volta a aparecer amanhã.'
      : 'O limite gratuito de hoje acabou. O compartilhamento volta amanhã; pode continuar jogando neste celular.'
  }
  if (live.status === 'offline') {
    if (following) return seenAtLine(live.liveAt)
    return `Sem internet${live.liveAt === undefined ? '' : ` desde ${TIME.format(live.liveAt)}`}. Pode continuar: o que mudar aqui vai para os outros quando a conexão voltar.`
  }
  if (live.status === 'outdated') return 'A mesa usa uma versão mais nova do app. Atualize para voltar a compartilhar.'
  if (live.status === 'error') return 'O compartilhamento deu problema. Feche e abra o app; o que está neste celular continua salvo.'
  if (live.stalled && live.status === 'live') return 'Suas mudanças ainda não chegaram aos outros. Elas ficam guardadas aqui e vão assim que der.'
  return undefined
}

/** The app says "here" every 4 minutes while open. */
export function seenLine(seenAt: number | undefined, now = Date.now()): string {
  if (seenAt === undefined) return 'Ainda não abriu'
  if (now - seenAt < HERE_MS) return 'Aqui agora'
  const sameDay = new Date(seenAt).toDateString() === new Date(now).toDateString()
  return sameDay ? `Visto às ${TIME.format(seenAt)}` : `Visto em ${DAY.format(seenAt)}`
}

export const inviteLink = (inviteId: string) => `${globalThis.location.origin}${import.meta.env.BASE_URL}#/convite/${inviteId}`

/** The invite in a pasted text: the link, a message with it, or only the code. */
export const readInviteId = (text: string): string | undefined => /(?:^|convite\/)([0-9a-f]{32})(?![0-9a-f])/.exec(text.trim())?.[1]
