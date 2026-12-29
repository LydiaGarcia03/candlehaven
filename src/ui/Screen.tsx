import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { buttonClasses } from './buttonClasses.ts'

export interface ScreenProps {
  title: string
  /** Line under the title, e.g. the campaign summary. */
  subtitle?: string
  /** Text link above the title, e.g. "Voltar à campanha". */
  back?: { to: string; label: string }
  /** Round buttons to the right of the title (undo, rules, settings). */
  actions?: ReactNode
  children: ReactNode
}

/** Screen frame: 18 px side margins, at most 480 px wide, title at the top. */
export function Screen({ title, subtitle, back, actions, children }: ScreenProps) {
  return (
    <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-3 px-screen pt-4 pb-4">
      {back && (
        <Link to={back.to} className={`${buttonClasses({ variant: 'text' })} self-start`}>
          {back.label}
        </Link>
      )}
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-title font-medium break-words">{title}</h1>
          {subtitle && <p className="text-support text-ink-soft">{subtitle}</p>}
        </div>
        {actions && <div className="flex shrink-0 gap-2">{actions}</div>}
      </header>
      {children}
    </div>
  )
}

/** A round icon button for the screen header. */
export function RoundLink({ to, label, children }: { to: string; label: string; children: ReactNode }) {
  return (
    <Link to={to} aria-label={label} className="flex size-touch items-center justify-center rounded-full bg-surface text-ink">
      {children}
    </Link>
  )
}
