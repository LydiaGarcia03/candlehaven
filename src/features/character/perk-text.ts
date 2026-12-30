/**
 * A perk written out in pt-BR from its data: "Remova 2 cartas −1", "Troque 1 carta −1 por 1 carta +1",
 * "Adicione 2 modificadores adicionais +1 com Empurrar 1". Terms come from the glossary (docs/regras.md).
 * A custom perk is a label reference, written through the markup.
 */
import { CONDITION_LABELS, ELEMENT_LABELS, MODIFIER_LABELS, TERM_LABELS } from '../../content/glossary.ts'
import { perkCards } from '../../rules/modifier-deck.ts'
import { renderMarkup } from '../../ui/markup.ts'

interface ModifierEffect {
  type: string
  value?: unknown
}

export interface PerkCard {
  count: number
  attackModifier: { type: string; rolling?: boolean; effects?: ModifierEffect[] }
}

export interface PerkData {
  type: string
  count: number
  cards?: PerkCard[]
  custom?: string
}

function effectText(effect: ModifierEffect): string {
  const value = typeof effect.value === 'number' || typeof effect.value === 'string' ? effect.value : undefined
  switch (effect.type) {
    case 'condition':
      return CONDITION_LABELS[value as keyof typeof CONDITION_LABELS] ?? String(value ?? '')
    case 'element':
      return ELEMENT_LABELS[value as keyof typeof ELEMENT_LABELS] ?? String(value ?? '')
    case 'push':
    case 'pull':
    case 'pierce':
    case 'shield':
      return `${TERM_LABELS[effect.type]} ${value ?? ''}`.trim()
    case 'heal':
      return `${TERM_LABELS.heal} ${value ?? ''}`.trim()
    case 'target':
      return Number(value ?? 1) > 1 ? `Adicionar ${value} alvos` : TERM_LABELS.addTarget
    case 'refreshItem':
      return TERM_LABELS.refreshItem
    default:
      return effect.type
  }
}

function cardText(card: PerkCard): string {
  const m = card.attackModifier
  const one = card.count === 1
  const kind = m.rolling ? (one ? 'modificador adicional' : 'modificadores adicionais') : one ? 'carta' : 'cartas'
  const parts = [`${card.count} ${kind} ${MODIFIER_LABELS[m.type] ?? m.type}`]
  const effects = (m.effects ?? []).map(effectText).filter(Boolean)
  if (effects.length > 0) parts.push(`com ${effects.join(' e ')}`)
  return parts.join(' ')
}

/** What a class card does besides its number: "Modificador adicional: Empurrar 1". */
export function cardDetail({ attackModifier: m }: PerkCard): string {
  const effects = (m.effects ?? []).map(effectText).filter(Boolean).join(' e ')
  return [m.rolling ? 'Modificador adicional' : '', effects].filter(Boolean).join(': ')
}

/** What to do with the cards on the table after marking (`boxes` > 0) or unmarking (< 0) boxes of a perk. */
export function deckChangeText(perk: PerkData, boxes: number, playerNumber: number | undefined): string | undefined {
  const moved = perkCards(perk, Math.abs(boxes))
  const [out, into] = boxes > 0 ? [moved.out, moved.into] : [moved.into, moved.out]
  const deck = playerNumber ? `baralho do jogador ${playerNumber}` : 'baralho deste personagem'
  const list = (cards: readonly PerkCard[]) => cards.map(cardText).join(' e ')
  const steps = []
  if (out.length > 0) steps.push(`Tire ${list(out as PerkCard[])} do ${deck}.`)
  if (into.length > 0) steps.push(`Ponha ${list(into as PerkCard[])}${out.length > 0 ? '' : ` no ${deck}`}.`)
  return steps.join(' ') || undefined
}

export const ignoresItemEffects = (perk: PerkData) => perk.custom?.includes('ignoreNegativeItem') === true

export const SPECIAL_PERK = 'Vantagem especial: veja a folha do personagem'

/** Special perks that the data only names. The first one is in the rulebook, page 44; the second follows its wording. */
const CUSTOM_PERKS: Record<string, string> = {
  ignoreNegativeItem: 'Ignore efeitos negativos de itens',
  ignoreNegativeScenario: 'Ignore efeitos negativos de cenário',
}

export function perkText(perk: PerkData, resolveData?: (key: string) => string | undefined): string {
  const cards = perk.cards ?? []
  const options = resolveData ? { resolveData } : {}
  if (perk.custom) {
    const special = CUSTOM_PERKS[/%game\.custom\.perks\.([^%\s]+)%/.exec(perk.custom)?.[1] ?? '']
    if (special) return cards.length > 0 ? `${special} e adicione ${cards.map(cardText).join(' e ')}` : special
    // Any other `%game.custom.…%` has no text in the data nor in docs/regras.md.
    const known = perk.custom.replace(/%game\.custom\.[^%\s]+%/g, '')
    return renderMarkup(known, options) || SPECIAL_PERK
  }
  switch (perk.type) {
    case 'add':
      return `Adicione ${cards.map(cardText).join(' e ')}`
    case 'remove':
      return `Remova ${cards.map(cardText).join(' e ')}`
    case 'replace': {
      const [from, ...to] = cards
      return `Troque ${from ? cardText(from) : ''} por ${to.map(cardText).join(' e ')}`
    }
    default:
      return cards.map(cardText).join(' e ')
  }
}
