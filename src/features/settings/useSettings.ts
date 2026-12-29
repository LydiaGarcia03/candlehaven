import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect } from 'react'
import { db, SETTINGS_ID } from '../../db/database.ts'
import { DEFAULT_SETTINGS, parseSettings, type Settings } from '../../db/settings-schema.ts'

/** The device preferences, live from the database. Defaults while loading. */
export function useSettings(): Settings {
  return useLiveQuery(async () => parseSettings(await db.settings.get(SETTINGS_ID)), [], DEFAULT_SETTINGS)
}

/** Puts the preferences on <html> as data attributes; theme.css turns them into fonts, sizes and colors. */
export function applySettings(settings: Settings, root: HTMLElement = document.documentElement) {
  root.dataset.font = settings.font
  root.dataset.size = settings.textSize
  root.dataset.candle = settings.candleColor
}

/** Keeps <html> in step with the stored preferences, so every change applies at once. */
export function useApplySettings() {
  const settings = useSettings()
  useEffect(() => {
    applySettings(settings)
  }, [settings])
}

export function canVibrate(): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function'
}
