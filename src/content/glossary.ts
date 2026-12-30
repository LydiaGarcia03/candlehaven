import type { ElementId, ElementState } from '../rules/elements.ts'

/**
 * Game terms as in the Portuguese rulebook (docs/regras.md, "Glossário"). The app always uses these.
 * They win over the translation in the game data.
 */
export const ELEMENT_LABELS: Record<ElementId, string> = {
  fire: 'Fogo',
  ice: 'Gelo',
  air: 'Ar',
  earth: 'Terra',
  light: 'Luz',
  dark: 'Escuridão',
}

export const ELEMENT_STATE_LABELS: Record<ElementState, string> = {
  strong: 'Forte',
  waning: 'Enfraquecendo',
  inert: 'Inerte',
}

export const CONDITION_LABELS = {
  poison: 'Veneno',
  wound: 'Ferimento',
  immobilize: 'Imobilizar',
  disarm: 'Desarmar',
  stun: 'Atordoar',
  muddle: 'Confundir',
  curse: 'Maldição',
  bless: 'Bênção',
  invisible: 'Invisível',
  strengthen: 'Fortalecer',
} as const

export type ConditionId = keyof typeof CONDITION_LABELS

/** What the symbol on each class box looks like. Only the drawing, never the class. */
export const BOX_LABELS: Record<string, string> = {
  'angry-face': 'Rosto bravo',
  circles: 'Círculos',
  eclipse: 'Lua',
  lightning: 'Raios',
  'music-note': 'Notas musicais',
  saw: 'Serra',
  squidface: 'Polvo',
  sun: 'Sol',
  'three-spears': 'Três lanças',
  triangles: 'Triângulos',
  'two-mini': 'Fera',
}

/** Effects written out among a monster's stats, by the ID in the data. */
export const MONSTER_EFFECT_LABELS: Record<string, string> = {
  advantage: 'Ataques com Vantagem',
  disadvantage: 'Atacantes ganham Desvantagem',
}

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
  retaliate: 'Retaliar',
  pierce: 'Perfurar',
  push: 'Empurrar',
  pull: 'Puxar',
  loot: 'Saquear',
  heal: 'Curar',
  jump: 'Salto',
  fly: 'Voo',
  addTarget: 'Adicionar alvo',
  refreshItem: 'Renovar item',
  perk: 'Vantagem adicional',
  personalQuest: 'Missão pessoal',
  battleGoal: 'Objetivo de batalha',
  rollingModifier: 'Modificador adicional',
  enhancement: 'Melhoria',
  retirement: 'Aposentadoria',
} as const
