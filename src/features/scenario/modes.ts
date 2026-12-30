import type { CombatMode } from '../../rules/combat.ts'

export const MODE_OPTIONS = [
  { value: 'tracking', label: 'Só marcação' },
  { value: 'calculated', label: 'Com cálculo' },
] as const

export const MODE_HINTS: Record<CombatMode, string> = {
  tracking: 'Vocês fazem as contas com as cartas e informam o total. Condições servem de lembrete.',
  calculated: 'No menu de quem sofre o ataque, "Calcular ataque": vocês informam o ataque e tocam nas cartas de modificador compradas. O app calcula o dano com escudo e condições.',
}
