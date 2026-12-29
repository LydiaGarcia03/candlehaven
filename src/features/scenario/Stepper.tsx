import { useId } from 'react'

export interface StepperProps {
  label: string
  value: number
  min: number
  max: number
  onChange: (value: number) => void
  note?: string
}

/** A small number with − and +, for values set before play (level, hero level). */
export function Stepper({ label, value, min, max, onChange, note }: StepperProps) {
  const id = useId()
  const button = 'flex size-touch shrink-0 items-center justify-center rounded-full bg-ground text-ink text-name font-bold disabled:opacity-40'
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <span id={id} className="text-strong font-bold">
          {label}
        </span>
        <div className="flex items-center gap-3" role="group" aria-labelledby={id}>
          <button type="button" className={button} aria-label={`Diminuir ${label.toLowerCase()}`} disabled={value <= min} onClick={() => onChange(value - 1)}>
            −
          </button>
          <span className="min-w-8 text-center font-display text-name font-bold tabular-nums" aria-live="polite">
            {value}
          </span>
          <button type="button" className={button} aria-label={`Aumentar ${label.toLowerCase()}`} disabled={value >= max} onClick={() => onChange(value + 1)}>
            +
          </button>
        </div>
      </div>
      {note && <p className="text-support text-ink-soft">{note}</p>}
    </div>
  )
}
