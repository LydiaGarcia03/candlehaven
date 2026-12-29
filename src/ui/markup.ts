import { CONDITION_LABELS, ELEMENT_LABELS, TERM_LABELS } from '../content/glossary.ts'

/**
 * The game texts carry markup such as `%game.condition.poison%` or `%game.action.attack:2%`.
 * Terms in the glossary (docs/regras.md) use its words. Other game terms keep their ID until they are in the
 * glossary. Data references (`%data.monster.x%`) go through `resolveData`; anything it does not know is left
 * out, so a text never shows a name the gate did not hand over.
 */
export interface MarkupOptions {
  resolveData?: (key: string) => string | undefined
}

const ACTION_LABELS: Record<string, string> = {
  shield: TERM_LABELS.shield,
  retaliate: TERM_LABELS.retaliate,
  pierce: TERM_LABELS.pierce,
  push: TERM_LABELS.push,
  pull: TERM_LABELS.pull,
  loot: TERM_LABELS.loot,
}

export function renderMarkup(text: string, options: MarkupOptions = {}): string {
  return text
    .replace(/%([^%\s]+)%/g, (_, token: string) => renderToken(token, options))
    .replace(/[ \t]{2,}/g, ' ')
    .trim()
}

function renderToken(token: string, { resolveData }: MarkupOptions): string {
  const [path = '', value] = token.split(':')
  const parts = path.split('.')
  if (parts[0] === 'data') return resolveData?.(path) ?? ''
  if (parts[0] !== 'game') return ''
  const [, kind, id = ''] = parts
  const withValue = (word: string) => (value === undefined ? word : `${word} ${value}`)
  switch (kind) {
    case 'damage':
      return `${id || value} de dano`
    case 'condition':
      return withValue(CONDITION_LABELS[id as keyof typeof CONDITION_LABELS] ?? id)
    case 'element':
      return ELEMENT_LABELS[id as keyof typeof ELEMENT_LABELS] ?? id
    case 'action':
      return withValue(ACTION_LABELS[id] ?? id)
    default:
      return withValue(id)
  }
}
