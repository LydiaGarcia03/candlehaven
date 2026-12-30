/** Event cards in words: what applied, what it changes, what the table does by hand and what waits for the next fight. */
import type { EventPlayRow } from '../../db/database.ts'
import { CONDITION_LABELS } from '../../content/glossary.ts'
import type { EventOutcomeView, Gate, ItemView } from '../../reveal/index.ts'
import { hasNext, type EventCondition, type EventEffect, type EventMember, type EventTable, type NextEffects } from '../../rules/events.ts'
import { isCardCondition } from '../../rules/next-scenario.ts'
import { itemName } from '../scenario/ending-content.ts'

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

export const EVENT_TYPES = [
  { type: 'city', title: 'Evento de cidade', of: 'da cidade' },
  { type: 'road', title: 'Evento de estrada', of: 'da estrada' },
] as const

/** `city-07` in words: "Evento de cidade" and 7. */
export function eventTitle(eventId: string): { title: string; number: string } {
  const [type, card = ''] = eventId.split('-')
  return { title: EVENT_TYPES.find((t) => t.type === type)?.title ?? 'Evento', number: String(Number(card)) }
}

/** The ID of the card with this number: they are printed with two digits. */
export const eventIdOf = (type: string, n: number) => `${type}-${String(n).padStart(2, '0')}`

export const joinNames = (names: readonly string[]) => (names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} e ${names.at(-1)}`)

/** What a donation left for the donor's next fight. */
export const blessingLine = (name: string, cards: number) => `${name} põe ${plural(cards, 'carta', 'cartas')} de ${CONDITION_LABELS.bless} no baralho de modificadores`

export type EventSituation = 'toApply' | 'waiting' | 'done'

/** Revealed and not applied; applied, with something waiting for the next fight; or over. */
export function eventSituation({ applied }: EventPlayRow): EventSituation {
  if (!applied) return 'toApply'
  return applied.usedIn === undefined && hasNext(applied.next) ? 'waiting' : 'done'
}

/** The condition as printed before an outcome. Classes by name only when they are in the party, so none is given away. */
export function conditionText(condition: EventCondition | undefined, applies: boolean, gate: Gate, party: readonly EventMember[], items: readonly ItemView[]): string | undefined {
  if (!condition) return undefined
  const [value, second] = (condition.values ?? []) as unknown[]
  switch (condition.type) {
    case 'character': {
      const here = [...new Set(party.map((m) => m.classId))].filter((id) => (condition.values ?? []).includes(id))
      const names = here.flatMap((id) => {
        const c = gate.class(id)
        return c.locked ? [] : [c.content.label]
      })
      if (!applies) return 'Pede uma classe que não está no grupo'
      return names.length > 0 ? `Vale por ter ${joinNames(names)} no grupo` : 'Vale por uma classe do grupo'
    }
    case 'reputationGT':
      return `Reputação maior que ${signed(Number(value))}`
    case 'reputationLT':
      return `Reputação menor que ${signed(Number(value))}`
    case 'payGold':
      return `Cada um paga ${String(value)} de ouro`
    case 'payCollectiveGold':
      return `O grupo paga ${String(value)} de ouro`
    case 'payCollectiveGoldConditional':
      return `O grupo paga ${[value, second]
        .map((v) => {
          const [price, limit] = ((v as EventCondition | undefined)?.values ?? []) as number[]
          return `${price} de ouro com reputação ${(v as EventCondition).type.endsWith('GT') ? 'maior' : 'menor'} que ${signed(limit ?? 0)}`
        })
        .join(', ou ')}`
    case 'payCollectiveItem':
      return `Vocês entregam ${itemName(items, String(value))}`
    case 'otherwise':
      return 'Caso contrário'
    default:
      return undefined
  }
}

const signed = (n: number) => (n < 0 ? `−${-n}` : String(n))

/** One effect that goes into the campaign, or undefined when it shows somewhere else (or does nothing). */
export function effectLine(effect: EventEffect, views: readonly EventOutcomeView[]): string | undefined {
  const n = Number(effect.values?.[0] ?? 0)
  const id = String(effect.values?.[0] ?? '')
  const items = views.flatMap((v) => v.items)
  const achievement = (key: string) => views.map((v) => v.achievementNames[key]).find(Boolean) ?? id
  switch (effect.type) {
    case 'gold':
    case 'goldAdditional':
      return `Cada um ganha ${n} de ouro`
    case 'loseGold':
      return `Cada um perde ${n} de ouro, ou o que tiver`
    case 'collectiveGold':
    case 'collectiveGoldAdditional':
      return `O grupo ganha ${n} de ouro para dividir`
    case 'loseCollectiveGold':
      return `O grupo perde ${n} de ouro, ou o que tiver`
    case 'experience':
      return `Cada um ganha ${n} de XP`
    case 'reputation':
    case 'reputationAdditional':
      return `Reputação: +${n}`
    case 'loseReputation':
      return `Reputação: −${n}`
    case 'prosperity':
      return `Prosperidade: +${n}`
    case 'loseProsperity':
      return `Prosperidade: −${n}, sem baixar o nível da cidade`
    case 'battleGoal':
      return `Cada um ganha ${plural(n, 'marca', 'marcas')} de objetivo`
    case 'loseBattleGoal':
      return `Cada um perde ${plural(n, 'marca', 'marcas')} de objetivo, sem perder vantagem já ganha`
    case 'partyAchievement':
      return `Conquista do grupo: ${achievement(`party:${id}`)}`
    case 'globalAchievement':
      return `Conquista global: ${achievement(`global:${id}`)}`
    case 'unlockScenario':
      return `O cenário ${id} entra na lista`
    case 'itemCollective':
      return `O grupo recebe ${itemName(items, id)}`
    case 'itemDesign':
      return `Projeto de item: ${itemName(items, id)}. Todas as cópias entram na loja`
    default:
      return undefined
  }
}

/** What the table does with the cards. `eventId` is the card just read. */
export function tableLines(table: EventTable, eventId: string): string[] {
  const deck = (type: string | undefined) => EVENT_TYPES.find((t) => t.type === type)?.of ?? ''
  const lines = table.events.map(({ type, card }) => `Ponham o evento ${deck(type)} ${Number(card)} no baralho e embaralhem.`)
  for (let i = 0; i < table.randomDesigns; i++) lines.push('Comprem 1 carta de projeto de item ao acaso e liberem pelo número, na loja de qualquer personagem.')
  if (table.card === 'remove') lines.push('Tirem esta carta do jogo.')
  else if (table.card === 'return') lines.push(`Devolvam esta carta ao fundo do baralho ${deck(eventId.split('-')[0])}, sem embaralhar.`)
  else lines.push('Sigam o símbolo no fim da opção para devolver ou tirar a carta.')
  return lines
}

/** What waits for the next fight. The first ones the app can put on the heroes; the others are for the table. */
export function nextLines(next: NextEffects): string[] {
  const lines: string[] = []
  const conditions = next.conditions.filter((id) => !isCardCondition(id))
  const name = (id: string) => CONDITION_LABELS[id as keyof typeof CONDITION_LABELS] ?? id
  if (next.damage > 0) lines.push(`Cada um começa com ${next.damage} de dano`)
  if (conditions.length > 0) lines.push(`Cada um começa com ${joinNames(conditions.map(name))}`)
  for (const card of ['bless', 'curse']) {
    const count = next.conditions.filter((id) => id === card).length
    if (count > 0) lines.push(`Cada um põe ${plural(count, 'carta', 'cartas')} de ${name(card)} no baralho de modificadores`)
  }
  if (next.discard > 0) lines.push(`Cada um começa com ${plural(next.discard, 'carta descartada', 'cartas descartadas')}`)
  if (next.minus1 > 0) lines.push(`Um de vocês põe ${plural(next.minus1, 'carta', 'cartas')} −1 no baralho de modificadores`)
  if (next.spendEach > 0) lines.push(`Cada um começa com ${plural(next.spendEach, 'item pequeno já consumido', 'itens pequenos já consumidos')}`)
  if (next.spendGroup > 0) lines.push(`O grupo começa com ${plural(next.spendGroup, 'item pequeno já consumido', 'itens pequenos já consumidos')}`)
  return lines
}
