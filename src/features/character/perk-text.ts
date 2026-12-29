/**
 * A perk written out in pt-BR from its data: "Remova 2 cartas −1", "Troque 1 carta −1 por 1 carta +1",
 * "Adicione 2 cartas +1 de rolagem com Empurrar 1". Terms come from the glossary (docs/regras.md).
 * A custom perk is a label reference, written through the markup.
 */
import { CONDITION_LABELS, ELEMENT_LABELS, TERM_LABELS } from '../../content/glossary.ts'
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

const VALUES: Record<string, string> = {
  minus2: '−2',
  minus1: '−1',
  plus0: '+0',
  plus1: '+1',
  plus2: '+2',
  plus3: '+3',
  plus4: '+4',
  null: 'nulo',
  double: '2x',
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
      return `Cura ${value ?? ''}`.trim()
    case 'target':
      return `+${value ?? 1} alvo`
    case 'refreshItem':
      return 'recarrega um item'
    default:
      return effect.type
  }
}

function cardText(card: PerkCard): string {
  const m = card.attackModifier
  const parts = [`${card.count} ${card.count === 1 ? 'carta' : 'cartas'} ${VALUES[m.type] ?? m.type}`]
  if (m.rolling) parts.push(`de ${TERM_LABELS.rollingModifier.split(' ').slice(-1)[0]?.toLowerCase()}`)
  const effects = (m.effects ?? []).map(effectText).filter(Boolean)
  if (effects.length > 0) parts.push(`com ${effects.join(' e ')}`)
  return parts.join(' ')
}

export const SPECIAL_PERK = 'Privilégio especial: veja o tabuleiro da classe'

export function perkText(perk: PerkData, resolveData?: (key: string) => string | undefined): string {
  const cards = perk.cards ?? []
  const options = resolveData ? { resolveData } : {}
  if (perk.custom) {
    // Game terms of special perks (`%game.custom.perks.x%`) have no text in the data nor in docs/regras.md yet.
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
