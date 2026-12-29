import { useEffect, useId, useRef, type ReactNode } from 'react'
import { CloseIcon, IconButton } from './icons.tsx'

export interface SheetProps {
  title: string
  onClose: () => void
  children: ReactNode
  /** Fixed at the bottom of the sheet, e.g. the main button. */
  footer?: ReactNode
}

/**
 * A panel that rises from the bottom, over the screen (keypad, monster, condition, scenario).
 * Escape, the ✕ button ("Fechar") or a tap outside closes it. Focus moves into it and back when it closes.
 */
export function Sheet({ title, onClose, children, footer }: SheetProps) {
  const id = useId()
  const panel = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    panel.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      opener?.focus?.()
    }
  }, [onClose])

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-end">
      <button type="button" aria-label="Fechar" tabIndex={-1} className="absolute inset-0 bg-ground/80" onClick={onClose} />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={id}
        tabIndex={-1}
        className="relative mx-auto flex max-h-[90dvh] w-full max-w-[480px] flex-col rounded-t-[18px] bg-surface text-ink outline-none"
      >
        <header className="flex items-center justify-between gap-3 pt-3 pr-2 pb-2 pl-screen">
          <h2 id={id} className="font-display text-name font-medium break-words">
            {title}
          </h2>
          <IconButton aria-label="Fechar" onClick={onClose}>
            <CloseIcon />
          </IconButton>
        </header>
        <div className="flex flex-col gap-3 overflow-y-auto px-screen pb-4">{children}</div>
        {footer && <div className="px-screen pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]">{footer}</div>}
      </div>
    </div>
  )
}
