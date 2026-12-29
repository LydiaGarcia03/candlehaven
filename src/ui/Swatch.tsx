import { Segmented } from './Segmented.tsx'

export interface SwatchOption<T extends string> {
  value: T
  /** Color name, read by screen readers: "Âmbar". */
  name: string
  color: string
}

export interface SwatchProps<T extends string> {
  label: string
  options: readonly SwatchOption<T>[]
  value: T
  onChange: (value: T) => void
}

/** Color choice. Like Segmented: the selected swatch has a light outline, not only its color. */
export function Swatch<T extends string>({ label, options, value, onChange }: SwatchProps<T>) {
  return (
    <Segmented
      label={label}
      value={value}
      onChange={onChange}
      optionClassName=""
      options={options.map((option) => ({
        value: option.value,
        ariaLabel: option.name,
        label: null,
        style: { backgroundColor: option.color },
        className: 'min-h-[52px]',
      }))}
    />
  )
}
