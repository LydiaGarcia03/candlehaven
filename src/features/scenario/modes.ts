import type { CombatMode } from '../../rules/combat.ts'

export const MODE_OPTIONS = [
  { value: 'tracking', label: 'Só marcação' },
  { value: 'calculated', label: 'Com cálculo' },
] as const

export const MODE_HINTS: Record<CombatMode, string> = {
  tracking: 'Vocês fazem as contas com as cartas e informam o total. Condições servem de lembrete.',
  calculated:
    'O app vai calcular o ataque a partir do valor base e da carta de modificador. Chega em uma próxima versão; por enquanto funciona como só marcação.',
}
