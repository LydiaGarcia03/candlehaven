/** Boxes and envelopes in words. */
import { BOX_LABELS } from '../../content/glossary.ts'
import { DONATIONS_GOAL } from '../../rules/city.ts'
import type { OpeningReason, OpeningTarget } from '../../rules/openings.ts'

export const boxName = (classId: string) => BOX_LABELS[classId] ?? 'Outra'

export function targetTitle(target: OpeningTarget | undefined): string {
  if (!target) return 'Novos eventos'
  return target.kind === 'class' ? `Caixa: ${boxName(target.id)}` : `Envelope ${target.id}`
}

export function reasonLine(reason: OpeningReason): string {
  switch (reason.type) {
    case 'technology':
      return 'Vocês juntaram 5 conquistas globais iguais'
    case 'drake':
      return 'Vocês têm duas conquistas de grupo que se completam'
    case 'donations':
      return `As doações chegaram a ${DONATIONS_GOAL} de ouro`
    case 'reputation':
      return `A reputação chegou a ${reason.value > 0 ? '+' : '−'}${Math.abs(reason.value)}`
    case 'scenario':
      return `Recompensa do cenário ${reason.id}`
    case 'retirement':
      return `${reason.name} se aposentou`
  }
}

/** Event cards to put in the decks: `city-75` and `road-66`. */
export function eventsLine(events: readonly string[]): string | undefined {
  if (events.length === 0) return undefined
  const cards = events.map((e) => `${Number(e.split('-')[1])} ${e.startsWith('city') ? 'da cidade' : 'da estrada'}`)
  return `Ponham ${cards.length === 1 ? 'o evento' : 'os eventos'} ${cards.join(' e ')} nos baralhos e embaralhem.`
}

/** The new events printed on the board of the class just opened. */
export const classEvents = (unlockEvent: string | undefined) => (unlockEvent ? [`city-${unlockEvent}`, `road-${unlockEvent}`] : [])
