import { useRef, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'

export interface SegmentedOption<T extends string> {
  value: T
  label: ReactNode
  /** Accessible name when the label is not text (e.g. a color swatch). */
  ariaLabel?: string
  /** Shown, but not to be chosen. */
  disabled?: boolean
  style?: CSSProperties
  className?: string
}

export interface SegmentedProps<T extends string> {
  /** Name of the group for screen readers, usually the visible heading. */
  label: string
  options: readonly SegmentedOption<T>[]
  value: T
  onChange: (value: T) => void
  /** Columns of the grid. Defaults to one per option. */
  columns?: number
  className?: string
  optionClassName?: string
}

/**
 * A single choice among a few options (radio group). The selected one always gets a light outline,
 * never only a different color. Arrow keys move the selection.
 */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
  columns = options.length,
  className = '',
  optionClassName = 'bg-surface text-ink',
}: SegmentedProps<T>) {
  // With nothing chosen yet, the first option is the way in for the keyboard.
  const noneSelected = !options.some((o) => o.value === value)
  const refs = useRef<(HTMLButtonElement | null)[]>([])

  const onKeyDown = (event: KeyboardEvent, index: number) => {
    const step = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0
    if (!step) return
    event.preventDefault()
    let next = index
    do next = (next + step + options.length) % options.length
    while (options[next]?.disabled && next !== index)
    const option = options[next]
    if (!option) return
    onChange(option.value)
    refs.current[next]?.focus()
  }

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={`grid gap-2 ${className}`}
      style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
    >
      {options.map((option, index) => {
        const selected = option.value === value
        return (
          <button
            key={option.value}
            ref={(element) => {
              refs.current[index] = element
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={option.ariaLabel}
            disabled={option.disabled}
            tabIndex={selected || (noneSelected && index === 0) ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => onKeyDown(event, index)}
            style={option.style}
            className={`min-h-touch rounded-base border-[3px] px-2 py-2 font-bold disabled:opacity-40 ${
              selected ? 'border-ink' : 'border-transparent'
            } ${optionClassName} ${option.className ?? ''}`}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
