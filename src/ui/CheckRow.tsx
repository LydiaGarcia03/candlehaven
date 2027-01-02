import type { ReactNode } from 'react'
import { CheckMark } from './CheckMark.tsx'

export interface CheckRowProps {
  checked: boolean
  onToggle: () => void
  title: string
  children?: ReactNode
  disabled?: boolean
}

/** A full-width checkbox line: the mark on the left, the name and a line of support text. */
export function CheckRow({ checked, onToggle, title, children, disabled = false }: CheckRowProps) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      disabled={disabled}
      onClick={onToggle}
      className="flex min-h-main w-full items-center gap-3 py-2 text-left text-ink"
    >
      <CheckMark on={checked} />
      <span className="min-w-0 flex-1">
        <span className="block text-strong font-bold break-words">{title}</span>
        {children && <span className="block text-support text-ink-soft">{children}</span>}
      </span>
    </button>
  )
}
