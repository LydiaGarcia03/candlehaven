/** Item cards in words: effect, where it goes and how it is used up (docs/regras.md, "Itens"). */
import { SLOT_LABELS } from '../../content/glossary.ts'
import type { Gate, ItemView } from '../../reveal/index.ts'
import { equipLimits, type ItemSlot } from '../../rules/campaign.ts'
import type { SlotOf } from '../../rules/items.ts'
import { renderMarkup } from '../../ui/markup.ts'

export function itemText(item: ItemView): string {
  return item.texts.map((t) => renderMarkup(t)).filter(Boolean).join(' ') || 'Veja o efeito na carta.'
}

export const slotLabel = (item: ItemView) => SLOT_LABELS[item.slot] ?? item.slot

export function usageText(item: ItemView): string {
  if (item.consumed) return 'Depois de usar, só volta no próximo cenário.'
  if (item.spent) return 'Depois de usar, volta no descanso longo.'
  return 'Vale sempre: não se gasta.'
}

export function minusOneText(count: number): string | undefined {
  if (count <= 0) return undefined
  return `Equipado, põe ${count} ${count === 1 ? 'carta' : 'cartas'} −1 no baralho de modificadores.`
}

/** The revealed items among these IDs. */
export function itemViews(gate: Gate, ids: readonly string[]): ItemView[] {
  return ids.flatMap((id) => {
    const item = gate.item(id)
    return item.locked ? [] : [item.content]
  })
}

export function slotLookup(gate: Gate): SlotOf {
  return (id) => {
    const item = gate.item(id)
    return item.locked ? undefined : (item.content.slot as ItemSlot)
  }
}

export function limitsText(level: number): string {
  const { small } = equipLimits(level)
  return `1 de cabeça, 1 de corpo, 1 de pernas, 2 de uma mão ou 1 de duas mãos e ${small} ${small === 1 ? 'item pequeno' : 'itens pequenos'}.`
}
