import type { CandleColorOption, FontOption, TextSizeOption } from '../../db/settings-schema.ts'

export const FONT_CHOICES: readonly { value: FontOption; label: string; family: string }[] = [
  { value: 'gothic', label: 'Gótica', family: 'var(--font-gothic)' },
  { value: 'classic', label: 'Clássica', family: 'var(--font-classic)' },
  { value: 'simple', label: 'Simples', family: 'var(--font-simple)' },
  { value: 'legible', label: 'Fácil de ler', family: 'var(--font-legible)' },
]

export const TEXT_SIZE_CHOICES: readonly { value: TextSizeOption; label: string; className: string }[] = [
  { value: 'small', label: 'Menor', className: 'text-small' },
  { value: 'medium', label: 'Médio', className: 'text-strong' },
  { value: 'large', label: 'Maior', className: 'text-main' },
]

export const CANDLE_COLOR_CHOICES: readonly { value: CandleColorOption; name: string; color: string }[] = [
  { value: 'amber', name: 'Âmbar', color: 'var(--color-candle-amber)' },
  { value: 'rose', name: 'Rosa', color: 'var(--color-candle-rose)' },
  { value: 'green', name: 'Verde', color: 'var(--color-candle-green)' },
  { value: 'blue', name: 'Azul', color: 'var(--color-candle-blue)' },
]
