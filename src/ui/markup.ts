import { CONDITION_LABELS, ELEMENT_LABELS, MODIFIER_LABELS, TERM_LABELS } from '../content/glossary.ts'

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
  move: 'Mover',
  attack: 'Ataque',
  range: 'Alcance',
  target: 'Alvo',
  heal: TERM_LABELS.heal,
  jump: TERM_LABELS.jump,
  fly: TERM_LABELS.fly,
}

/** What a bonus adds to. The card prints only the symbol, so the word is written out. */
export const BONUS_LABELS: Record<string, string> = { attack: 'ao Ataque', move: 'ao Movimento', range: 'ao Alcance', heal: 'à Cura' }

export function renderMarkup(text: string, options: MarkupOptions = {}): string {
  return text
    // A word printed in the class color: the word itself comes after the colon.
    .replace(/%data\.characterColored\.[^%:]+:([^%]+)%/g, '$1')
    // A bonus says what it adds to, unless the text already does: "+2 ao movimento".
    .replace(/%game\.action\.(\w+)\.valueSign:[^%]+%(?!\s*(?:ao|à)\s)/g, (mark, id: string) => (BONUS_LABELS[id] ? `${mark} ${BONUS_LABELS[id]}` : mark))
    .replace(/%([^%\s]+(?::\s+[^%\s]+)?)%/g, (_, token: string) => renderToken(token, options))
    .replace(/[ \t]{2,}/g, ' ')
    .trim()
}

function renderToken(token: string, { resolveData }: MarkupOptions): string {
  const [path = '', value] = token.split(':').map((part) => part.trim())
  const parts = path.split('.')
  if (parts[0] === 'data') return resolveData?.(path) ?? ''
  if (parts[0] !== 'game') return ''
  const [, kind, id = '', detail = ''] = parts
  const withValue = (word: string) => (value === undefined ? word : `${word} ${value}`)
  switch (kind) {
    case 'damage':
      return id || value ? `${id || value} de dano` : 'dano'
    case 'characterIconColoredBg':
      // The class symbol, next to a word that already says it.
      return ''
    case 'condition':
      return withValue(CONDITION_LABELS[id as keyof typeof CONDITION_LABELS] ?? id)
    case 'attackmodifier':
      return MODIFIER_LABELS[id] ?? id
    case 'card':
      // The other card marks are icons next to a word that already says it ("recupere", "renove").
      return id === 'experience' ? `${value} de XP` : ''
    case 'items':
      return detail === 'small' ? 'pequenos' : ''
    case 'element':
      if (id === 'consume' || id === 'create') return ELEMENT_LABELS[detail as keyof typeof ELEMENT_LABELS] ?? 'qualquer elemento'
      return ELEMENT_LABELS[id as keyof typeof ELEMENT_LABELS] ?? id
    case 'action':
      if (detail === 'valueSign') return Number(value) > 0 ? `+${value}` : (value ?? '').replace('-', '−')
      return withValue(ACTION_LABELS[id] ?? id)
    default:
      return withValue(id)
  }
}
