export type ButtonVariant = 'primary' | 'secondary' | 'text'

export interface ButtonLook {
  variant?: ButtonVariant
  /** Primary button background: the candle color (default), wax or the ground color. */
  tone?: 'accent' | 'ink' | 'ground'
  /** The screen's main action: full width, at the bottom of the screen, with the hero corner. */
  main?: boolean
}

const PRIMARY_TONES = {
  accent: 'bg-accent text-on-accent',
  ink: 'bg-ink text-on-accent',
  ground: 'bg-ground text-ink',
} as const

/** Classes of a button, also used by links that look like buttons. */
export function buttonClasses({ variant = 'primary', tone = 'accent', main = false }: ButtonLook = {}) {
  const base = 'inline-flex items-center justify-center gap-2 text-center disabled:opacity-50'
  const shape = main
    ? 'min-h-main w-full rounded-main text-main font-extrabold'
    : 'min-h-touch rounded-base text-strong font-bold'
  const padding = variant === 'text' ? '' : main ? 'px-5' : 'px-4'
  const look =
    variant === 'primary'
      ? PRIMARY_TONES[tone]
      : variant === 'secondary'
        ? 'border-2 border-outline text-ink'
        : 'text-accent'
  return `${base} ${shape} ${padding} ${look}`
}
