/** A chest's content in words, for the fight and for the campaign. */
import { CONDITION_LABELS } from '../../content/glossary.ts'
import type { ChestView } from '../../reveal/index.ts'
import { rewardIds } from '../../rules/chest-rewards.ts'
import { renderMarkup } from '../../ui/markup.ts'

export function chestLines(chest: ChestView): string[] {
  const names = (value: string) =>
    rewardIds(value)
      .map((id) => {
        const item = chest.items.find((i) => String(i.id) === id)
        return item ? `${item.label} (item ${id})` : `Item ${id}`
      })
      .join(' e ')
  return chest.rewards.map((reward) => {
    const value = reward.value ?? ''
    switch (reward.type) {
      case 'gold':
        return `${value} de ouro`
      case 'experience':
        return `${value} de XP`
      case 'item':
        return names(value)
      case 'itemDesign':
        return `Projeto de item: ${names(value)}`
      case 'randomItemDesign':
        return 'Projeto de item aleatório: comprem 1 carta do baralho de projetos'
      case 'randomScenario':
        return 'Cenário aleatório: comprem 1 carta do baralho de cenários'
      case 'scenario':
        return `Cenário ${value} liberado`
      case 'battleGoal':
        return `${value} ${value === '1' ? 'marca' : 'marcas'} de objetivo de batalha`
      case 'damage':
        return `Quem abriu sofre ${value} de dano`
      case 'condition':
        return `Quem abriu recebe ${(CONDITION_LABELS as Record<string, string>)[value] ?? value}`
      default:
        return chest.text ? renderMarkup(chest.text) : 'Veja o efeito no livro de cenários'
    }
  })
}
