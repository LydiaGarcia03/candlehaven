import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react'
import { Button } from './Button.tsx'
import { dropStrayClick } from './usePress.ts'

export const REVEAL_HOLD_MS = 800

export interface HoldToRevealProps {
  /** Button text, e.g. "Segure para abrir". */
  label: string
  /** The question asked to keyboard and screen reader users, e.g. "Abrir o baú 7?". */
  question?: string
  onReveal: () => void
  /** Follows the hold, for a picture that moves with it (the chest). */
  onHoldChange?: (holding: boolean) => void
}

/**
 * Revealing cannot be undone for whoever read it, so it is never a single tap.
 * Finger or mouse: hold for 800 ms while the background fills; letting go earlier cancels.
 * Keyboard and screen reader: one activation asks "Revelar?" with confirm and cancel.
 */
export function HoldToReveal({ label, question = 'Revelar?', onReveal, onHoldChange }: HoldToRevealProps) {
  const [holding, setHoldingState] = useState(false)
  const [asking, setAsking] = useState(false)
  const [hint, setHint] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const pointerPressed = useRef(false)
  const setHolding = (next: boolean) => {
    setHoldingState(next)
    onHoldChange?.(next)
  }

  useEffect(() => () => clearTimeout(timer.current), [])

  // The activated button disappears; focus goes to the question so a screen reader reads it.
  const questionRef = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    if (asking) questionRef.current?.focus()
  }, [asking])

  const start = (event: PointerEvent) => {
    if (event.button !== 0) return
    const button = event.currentTarget
    pointerPressed.current = true
    setHint(false)
    setHolding(true)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      timer.current = undefined
      setHolding(false)
      dropStrayClick(button, { down: true })
      onReveal()
    }, REVEAL_HOLD_MS)
  }

  /** Released early (pointerup) or interrupted (scroll, finger off the button). */
  const stop = (released: boolean) => {
    if (timer.current === undefined) return
    clearTimeout(timer.current)
    timer.current = undefined
    setHolding(false)
    setHint(true)
    // An interrupted press is not followed by a click, so the next click is not ours to ignore.
    if (!released) pointerPressed.current = false
  }

  const onClick = (event: MouseEvent) => {
    event.preventDefault()
    // A pointer press is handled by the hold. A click without one comes from the keyboard or a screen reader.
    if (pointerPressed.current) {
      pointerPressed.current = false
      return
    }
    setAsking(true)
  }

  if (asking) {
    return (
      <div role="group" aria-label={question} className="flex flex-col gap-2">
        <p ref={questionRef} tabIndex={-1} className="text-body">
          {question}
        </p>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" onClick={() => setAsking(false)}>
            Cancelar
          </Button>
          <Button
            onClick={() => {
              setAsking(false)
              onReveal()
            }}
          >
            Revelar
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-2">
      {hint && (
        <p className="text-center text-support text-ink-soft" role="status">
          Segure até a barra encher.
        </p>
      )}
      <button
        type="button"
        className="no-callout relative isolate min-h-reveal w-full overflow-hidden rounded-main bg-accent px-5 text-main font-extrabold text-on-accent"
        onPointerDown={start}
        onPointerUp={() => stop(true)}
        onPointerLeave={() => stop(false)}
        onPointerCancel={() => stop(false)}
        onClick={onClick}
        onContextMenu={(event) => event.preventDefault()}
        data-holding={holding}
      >
        <span
          aria-hidden="true"
          className="hold-fill absolute inset-y-0 left-0 -z-10 bg-ink"
          style={{
            width: holding ? '100%' : '0%',
            transition: holding ? `width ${REVEAL_HOLD_MS}ms linear` : 'width 150ms ease-out',
          }}
        />
        {label}
      </button>
    </div>
  )
}
