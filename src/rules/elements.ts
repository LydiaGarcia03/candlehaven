/** Element IDs as used in the game data. Labels live in src/content/glossary.ts. */
export const ELEMENTS = ['fire', 'ice', 'air', 'earth', 'light', 'dark'] as const
export type ElementId = (typeof ELEMENTS)[number]

export type ElementState = 'strong' | 'waning' | 'inert'

/** Tapping an element candle: inert → strong → waning → inert (docs/design.md, "Candle"). */
export function nextElementStateOnTap(state: ElementState): ElementState {
  switch (state) {
    case 'inert':
      return 'strong'
    case 'strong':
      return 'waning'
    case 'waning':
      return 'inert'
  }
}

/** Round cleanup: strong → waning → inert (docs/regras.md, "Rodada"). */
export function waneElement(state: ElementState): ElementState {
  return state === 'strong' ? 'waning' : 'inert'
}

export type ElementBoard = Record<ElementId, ElementState>

export const INERT_BOARD: ElementBoard = {
  fire: 'inert',
  ice: 'inert',
  air: 'inert',
  earth: 'inert',
  light: 'inert',
  dark: 'inert',
}

/** End of round: all elements wane together. */
export function waneAll(board: ElementBoard): ElementBoard {
  return Object.fromEntries(ELEMENTS.map((id) => [id, waneElement(board[id])])) as ElementBoard
}
