import type { ElementId, ElementState } from '../rules/elements.ts'

/**
 * Game terms as printed in our box (docs/regras.md, "Glossário"). The app always uses these.
 * They win over the translation in the game data.
 */
export const ELEMENT_LABELS: Record<ElementId, string> = {
  fire: 'Fogo',
  ice: 'Água',
  air: 'Ar',
  earth: 'Terra',
  light: 'Luz',
  dark: 'Trevas',
}

export const ELEMENT_STATE_LABELS: Record<ElementState, string> = {
  strong: 'Forte',
  waning: 'Diminuindo',
  inert: 'Inerte',
}

export const CONDITION_LABELS = {
  poison: 'Veneno',
  wound: 'Ferimento',
  immobilize: 'Imobilizar',
  disarm: 'Desarme',
  stun: 'Atordoar',
  muddle: 'Confusão',
  curse: 'Amaldiçoado',
  bless: 'Abençoado',
  invisible: 'Invisível',
  strengthen: 'Fortalecimento',
} as const

export type ConditionId = keyof typeof CONDITION_LABELS

/** Attack modifier cards, as printed. */
export const MODIFIER_LABELS: Record<string, string> = {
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

/** Where an item goes on the character. */
export const SLOT_LABELS: Record<string, string> = {
  head: 'Cabeça',
  body: 'Corpo',
  legs: 'Pernas',
  onehand: 'Uma mão',
  twohand: 'Duas mãos',
  small: 'Item pequeno',
}

export const TERM_LABELS = {
  shield: 'Escudo',
  retaliate: 'Retaliação',
  pierce: 'Perfurar',
  push: 'Empurrar',
  pull: 'Puxar',
  loot: 'Saquear',
  perk: 'Privilégio',
  personalQuest: 'Missão pessoal',
  battleGoal: 'Objetivo de batalha',
  rollingModifier: 'Modificador de rolagem',
  enhancement: 'Aprimoramento',
  retirement: 'Aposentadoria',
} as const
