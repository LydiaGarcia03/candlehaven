import { useEffect } from 'react'
import { canVibrate, useSettings } from '../settings/useSettings.ts'

/**
 * Keeps the screen on while the combat screen is open, if the setting asks for it. The browser drops the
 * lock when the app goes to the background, so it is asked again on return. Without support, nothing happens.
 */
export function useKeepScreenOn(active: boolean) {
  const { keepScreenOn } = useSettings()
  const wanted = active && keepScreenOn
  useEffect(() => {
    if (!wanted || typeof navigator === 'undefined' || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | undefined
    let cancelled = false
    const request = async () => {
      if (document.visibilityState !== 'visible' || (lock && !lock.released)) return
      try {
        const next = await navigator.wakeLock.request('screen')
        if (cancelled) void next.release()
        else lock = next
      } catch {
        // Refused (battery saver, no permission): the screen just follows the phone's own timeout.
      }
    }
    void request()
    document.addEventListener('visibilitychange', request)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', request)
      void lock?.release()
    }
  }, [wanted])
}

/** A short buzz when health changes, if the setting asks for it and the phone can. */
export function useHpBuzz(): () => void {
  const { vibrate } = useSettings()
  return () => {
    if (vibrate && canVibrate()) navigator.vibrate(15)
  }
}
