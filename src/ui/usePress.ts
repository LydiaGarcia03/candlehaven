import { useCallback, useEffect, useRef, type MouseEvent, type PointerEvent } from 'react'

export interface PressOptions {
  /** A tap: a pointer released before the hold time, or a keyboard / screen reader activation. */
  onPress: () => void
  /** Holding for `holdMs`. When given, a hold runs this instead of `onPress`. */
  onHold?: () => void
  /** Holding repeats `onPress` every `repeatMs` after `holdMs`. Ignored when `onHold` is given. */
  repeat?: boolean
  holdMs?: number
  repeatMs?: number
  disabled?: boolean
}

export const HOLD_MS = 500
export const REPEAT_MS = 120

/**
 * What a hold opens comes up under the finger, and lifting it would click whatever is there. The click that ends this
 * touch is dropped, wherever it lands.
 */
function ignoreClickOfThisTouch() {
  const drop = (event: Event) => {
    event.preventDefault()
    event.stopPropagation()
    window.removeEventListener('click', drop, true)
  }
  const lifted = () => {
    window.removeEventListener('pointerup', lifted, true)
    window.removeEventListener('pointercancel', lifted, true)
    // The click, if any, comes right after.
    setTimeout(() => window.removeEventListener('click', drop, true), 100)
  }
  window.addEventListener('click', drop, true)
  window.addEventListener('pointerup', lifted, true)
  window.addEventListener('pointercancel', lifted, true)
}

/**
 * Pointer handling shared by the touch targets. Actions fire on release, never on touch down,
 * so starting to scroll over a button does not change anything (the browser sends pointercancel).
 */
export function usePress({
  onPress,
  onHold,
  repeat = false,
  holdMs = HOLD_MS,
  repeatMs = REPEAT_MS,
  disabled = false,
}: PressOptions) {
  const holdTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const repeatTimer = useRef<ReturnType<typeof setInterval> | undefined>(undefined)
  const pressing = useRef(false)
  const held = useRef(false)
  /** Set when a pointer sequence already handled the press, so the click that follows is ignored. */
  const handledByPointer = useRef(false)

  const latest = useRef({ onPress, onHold })
  useEffect(() => {
    latest.current = { onPress, onHold }
  })

  const clearTimers = useCallback(() => {
    clearTimeout(holdTimer.current)
    clearInterval(repeatTimer.current)
    holdTimer.current = undefined
    repeatTimer.current = undefined
  }, [])

  useEffect(() => clearTimers, [clearTimers])

  const onPointerDown = (event: PointerEvent) => {
    if (disabled || event.button !== 0) return
    pressing.current = true
    held.current = false
    handledByPointer.current = true
    clearTimers()
    if (!onHold && !repeat) return
    holdTimer.current = setTimeout(() => {
      held.current = true
      if (latest.current.onHold) {
        ignoreClickOfThisTouch()
        latest.current.onHold()
        return
      }
      latest.current.onPress()
      repeatTimer.current = setInterval(() => latest.current.onPress(), repeatMs)
    }, holdMs)
  }

  const onPointerUp = () => {
    if (!pressing.current) return
    pressing.current = false
    clearTimers()
    if (!held.current && !disabled) latest.current.onPress()
  }

  const cancel = () => {
    // On touch, pointerleave also fires after pointerup and before click: only a press still going on is cancelled.
    if (!pressing.current) return
    pressing.current = false
    // A cancelled press (scroll, finger slid off) is not followed by a click.
    handledByPointer.current = false
    clearTimers()
  }

  const onClick = (event: MouseEvent) => {
    event.preventDefault()
    if (handledByPointer.current) {
      handledByPointer.current = false
      return
    }
    if (!disabled) latest.current.onPress()
  }

  return {
    onPointerDown,
    onPointerUp,
    onPointerLeave: cancel,
    onPointerCancel: cancel,
    onClick,
    onContextMenu: (event: MouseEvent) => event.preventDefault(),
  }
}
