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

/** How long a click may take to come after the finger lifts: a slow phone draws the new screen first. */
const CLICK_WAIT_MS = 700

/**
 * What a press opens is on the screen before the browser sends the click of that same touch, which then lands on
 * whatever came up under the finger. This drops that click when it falls outside the button that was pressed. It ends
 * with the click, with the next touch, or after a while when no click comes.
 * `down`: the finger is still on the screen. `onMiss`: the button's own click did not come and is not coming.
 */
export function dropStrayClick(button: Element, { down = false, onMiss }: { down?: boolean; onMiss?: () => void } = {}) {
  let timer: ReturnType<typeof setTimeout> | undefined
  const end = () => {
    clearTimeout(timer)
    window.removeEventListener('click', onClick, true)
    window.removeEventListener('pointerdown', miss, true)
    window.removeEventListener('pointerup', lifted, true)
    window.removeEventListener('pointercancel', lifted, true)
  }
  const miss = () => {
    end()
    onMiss?.()
  }
  const onClick = (event: Event) => {
    if (button.contains(event.target as Node)) return end()
    miss()
    event.preventDefault()
    event.stopPropagation()
  }
  const lifted = () => {
    timer = setTimeout(miss, CLICK_WAIT_MS)
  }
  window.addEventListener('click', onClick, true)
  window.addEventListener('pointerdown', miss, true)
  if (!down) return lifted()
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

  /** No click is left to ignore: the next one comes from the keyboard or a screen reader. */
  const forgetPointer = () => {
    handledByPointer.current = false
  }

  const onPointerDown = (event: PointerEvent) => {
    if (disabled || event.button !== 0) return
    const button = event.currentTarget
    pressing.current = true
    held.current = false
    handledByPointer.current = true
    clearTimers()
    if (!onHold && !repeat) return
    holdTimer.current = setTimeout(() => {
      held.current = true
      if (latest.current.onHold) {
        dropStrayClick(button, { down: true, onMiss: forgetPointer })
        latest.current.onHold()
        return
      }
      latest.current.onPress()
      repeatTimer.current = setInterval(() => latest.current.onPress(), repeatMs)
    }, holdMs)
  }

  const onPointerUp = (event: PointerEvent) => {
    if (!pressing.current) return
    pressing.current = false
    clearTimers()
    if (held.current || disabled) return
    dropStrayClick(event.currentTarget, { onMiss: forgetPointer })
    latest.current.onPress()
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
