import type { ReactNode } from 'react'
import { usePress } from './usePress.ts'

export interface HpControlProps {
  value: number
  max: number
  /** Called with −1 or +1. Holding a button repeats it. The caller saves the change. */
  onChange: (delta: -1 | 1) => void
  /** Name for screen readers, e.g. "Bruto". */
  name: string
  /**
   * `turn`: the figure whose turn it is (60 px buttons, big number). `block`: any other block.
   * `row`: one line, for figures whose turn it is not ("4 / 6" between outlined 48 px buttons).
   * `sheet`: the figure's menu (60 px buttons).
   */
  size?: keyof typeof SIZES | 'row'
  /** Shown at 0 health, e.g. "Exausto" or "Derrotado" buttons. The number stays visible. */
  atZero?: ReactNode
}

const SIZES = {
  turn: { button: 'size-hp-button', value: 'text-hp-turn', max: 'text-name' },
  sheet: { button: 'size-hp-button', value: 'text-reveal', max: 'text-main' },
  block: { button: 'size-touch', value: 'text-hp', max: 'text-strong' },
} as const

/** "/ 10", read aloud as "de 10". */
function Max({ value, className }: { value: number; className: string }) {
  return (
    <span className={`${className} whitespace-nowrap`}>
      <span aria-hidden="true"> / {value}</span>
      <span className="sr-only"> de {value}</span>
    </span>
  )
}

/** − on the left, the health, + on the right. */
export function HpControl({ value, max, onChange, name, size = 'block', atZero }: HpControlProps) {
  if (size === 'row') {
    const outlined = 'size-touch shrink-0 rounded-full border-2 border-outline text-ink flex items-center justify-center disabled:opacity-40 no-callout'
    return (
      <div className="flex shrink-0 items-center gap-1">
        <PressButton className={outlined} label={`Tirar 1 de vida de ${name}`} disabled={value <= 0} onPress={() => onChange(-1)}>
          <MinusIcon />
        </PressButton>
        <p className="min-w-14 text-center font-display font-bold whitespace-nowrap" aria-live="polite">
          <span className="sr-only">{`Vida de ${name}: `}</span>
          <span className="text-name tabular-nums">{value}</span>
          <Max value={max} className="text-support" />
        </p>
        <PressButton className={outlined} label={`Somar 1 de vida a ${name}`} disabled={value >= max} onPress={() => onChange(1)}>
          <PlusIcon />
        </PressButton>
      </div>
    )
  }
  const look = SIZES[size]
  const button = `${look.button} shrink-0 rounded-full bg-ground text-ink flex items-center justify-center disabled:opacity-40 no-callout`
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <PressButton className={button} label={`Tirar 1 de vida de ${name}`} disabled={value <= 0} onPress={() => onChange(-1)}>
          <MinusIcon />
        </PressButton>
        <p className="flex items-baseline gap-2 font-display font-bold" aria-live="polite">
          <span className="sr-only">{`Vida de ${name}: `}</span>
          <span key={value} className={`${look.value} tabular-nums`}>
            {value}
          </span>
          <Max value={max} className={look.max} />
        </p>
        <PressButton className={button} label={`Somar 1 de vida a ${name}`} disabled={value >= max} onPress={() => onChange(1)}>
          <PlusIcon />
        </PressButton>
      </div>
      {value <= 0 && atZero}
    </div>
  )
}

function PressButton({
  className,
  label,
  disabled,
  onPress,
  children,
}: {
  className: string
  label: string
  disabled: boolean
  onPress: () => void
  children: ReactNode
}) {
  const press = usePress({ onPress, repeat: true, disabled })
  return (
    <button type="button" className={className} aria-label={label} disabled={disabled} {...press}>
      {children}
    </button>
  )
}

function MinusIcon() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M6 12h12" />
    </svg>
  )
}

function PlusIcon() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <path d="M6 12h12M12 6v12" />
    </svg>
  )
}
