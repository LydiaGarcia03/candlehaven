import { useEffect, useId, useRef, type ReactNode } from 'react'
import { Button } from './Button.tsx'

export interface SheetProps {
  title: string
  onClose: () => void
  children: ReactNode
  /** Fixed at the bottom of the sheet, e.g. the main button. */
  footer?: ReactNode
}

/**
 * A panel that rises from the bottom, over the screen (keypad, monster, condition, scenario).
 * Escape, the "Fechar" button or a tap outside closes it. Focus moves into it and back when it closes.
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
        <header className="flex items-start justify-between gap-3 px-screen pt-4 pb-2">
          <h2 id={id} className="font-display text-name font-medium break-words">
            {title}
          </h2>
          <Button variant="text" onClick={onClose}>
            Fechar
          </Button>
        </header>
        <div className="flex flex-col gap-3 overflow-y-auto px-screen pb-4">{children}</div>
        {footer && <div className="pb-safe px-screen pt-2 pb-4">{footer}</div>}
      </div>
    </div>
  )
}
