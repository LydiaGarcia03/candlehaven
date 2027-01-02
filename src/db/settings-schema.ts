import { z } from 'zod'

export const FONT_OPTIONS = ['gothic', 'classic', 'simple', 'legible'] as const
export const TEXT_SIZE_OPTIONS = ['small', 'medium', 'large'] as const
export const CANDLE_COLOR_OPTIONS = ['amber', 'rose', 'green', 'blue'] as const

export type FontOption = (typeof FONT_OPTIONS)[number]
export type TextSizeOption = (typeof TEXT_SIZE_OPTIONS)[number]
export type CandleColorOption = (typeof CANDLE_COLOR_OPTIONS)[number]

/** Device preferences. Never synced and never part of a campaign or its backup. */
export const settingsSchema = z.object({
  font: z.enum(FONT_OPTIONS),
  textSize: z.enum(TEXT_SIZE_OPTIONS),
  candleColor: z.enum(CANDLE_COLOR_OPTIONS),
  keepScreenOn: z.boolean(),
  vibrate: z.boolean(),
  /** IDs of the characters of whoever owns this device. */
  myCharacters: z.array(z.string()),
})

export type Settings = z.infer<typeof settingsSchema>

export const DEFAULT_SETTINGS: Settings = {
  font: 'gothic',
  textSize: 'medium',
  candleColor: 'amber',
  keepScreenOn: true,
  vibrate: false,
  myCharacters: [],
}

/**
 * Reads whatever is stored and keeps each valid field, falling back to the default for the rest.
 * A bad value in one field never resets the others.
 */
export function parseSettings(stored: unknown): Settings {
  const source = typeof stored === 'object' && stored !== null ? (stored as Record<string, unknown>) : {}
  const shape = settingsSchema.shape
  const pick = <K extends keyof Settings>(key: K): Settings[K] => {
    const result = shape[key].safeParse(source[key])
    return result.success ? (result.data as Settings[K]) : DEFAULT_SETTINGS[key]
  }
  return {
    font: pick('font'),
    textSize: pick('textSize'),
    candleColor: pick('candleColor'),
    keepScreenOn: pick('keepScreenOn'),
    vibrate: pick('vibrate'),
    myCharacters: pick('myCharacters'),
  }
}
