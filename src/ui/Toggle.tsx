import { useId } from 'react'

export interface ToggleProps {
  label: string
  checked: boolean
  onChange: (checked: boolean) => void
}

/** A labeled switch. The whole row is the touch target; on and off differ by knob position, not only by color. */
export function Toggle({ label, checked, onChange }: ToggleProps) {
  const id = useId()
  return (
    <div className="flex min-h-touch items-center justify-between gap-3">
      <label id={`${id}-label`} htmlFor={id} className="flex-1 py-2 text-strong font-bold">
        {label}
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-labelledby={`${id}-label`}
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className="flex min-h-touch shrink-0 items-center"
      >
        <span
          aria-hidden="true"
          className={`flex h-8 w-14 items-center rounded-full border-2 px-0.5 transition-colors duration-150 ${
            checked ? 'border-on bg-on' : 'border-outline bg-line'
          }`}
        >
          <span
            className={`size-6 rounded-full bg-ink transition-transform duration-150 ${checked ? 'translate-x-6' : 'translate-x-0'}`}
          />
        </span>
      </button>
    </div>
  )
}
