import { useEffect, useEffectEvent, useId, useRef, type ReactNode, type Ref } from 'react'
import { BackButton } from './BackLink.tsx'
import { CloseIcon, IconButton } from './icons.tsx'

export interface SheetProps {
  title: string
  /** A line below the title, part of the panel's name ("Elite 2"). */
  subtitle?: ReactNode
  onClose: () => void
  children: ReactNode
  /** A small button right after the title. */
  titleAction?: ReactNode
  /** Fixed at the bottom of the sheet, e.g. the main button. */
  footer?: ReactNode
  /** Always the full height, so it does not jump while its content changes. */
  tall?: boolean
  /** Inside a sheet with more than one step: the way back, in place of the visible title. */
  back?: { label: string; onClick: () => void }
  /** The part that scrolls. */
  scrollRef?: Ref<HTMLDivElement>
}

/**
 * A panel that rises from the bottom, over the screen (keypad, monster, condition, scenario).
 * Escape, the ✕ button ("Fechar") or a tap outside closes it. Focus moves into it and back when it closes.
 */
export function Sheet({ title, subtitle, titleAction, onClose, children, footer, tall = false, back, scrollRef }: SheetProps) {
  const id = useId()
  const panel = useRef<HTMLDivElement>(null)
  // Not a dependency below: a new onClose at each render of the screen must not take the focus from a field.
  const close = useEffectEvent(onClose)

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    panel.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close()
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      opener?.focus?.()
    }
  }, [])

  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-end">
      <button type="button" aria-label="Fechar" tabIndex={-1} className="absolute inset-0 bg-ground/80" onClick={onClose} />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={back ? undefined : subtitle ? `${id} ${id}-sub` : id}
        aria-label={back ? title : undefined}
        tabIndex={-1}
        className={`relative mx-auto flex w-full max-w-[480px] flex-col rounded-t-[18px] bg-surface text-ink outline-none ${tall ? 'h-[90dvh]' : 'max-h-[90dvh]'}`}
      >
        <header className="flex items-center justify-between gap-3 pt-3 pr-2 pb-2 pl-screen">
          {back ? (
            <BackButton {...back} />
          ) : (
            <div className="flex min-w-0 flex-1 items-center gap-1">
              <div className="min-w-0 flex-1">
                <h2 id={id} className="font-display text-name font-medium break-words">
                  {title}
                </h2>
                {subtitle && (
                  <p id={`${id}-sub`} className="text-strong font-bold">
                    {subtitle}
                  </p>
                )}
              </div>
              {titleAction}
            </div>
          )}
          <IconButton aria-label="Fechar" onClick={onClose}>
            <CloseIcon />
          </IconButton>
        </header>
        <div ref={scrollRef} className={`flex flex-col gap-3 overflow-y-auto px-screen pb-4 ${tall ? 'flex-1' : ''}`}>{children}</div>
        {footer && <div className="px-screen pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]">{footer}</div>}
      </div>
    </div>
  )
}
