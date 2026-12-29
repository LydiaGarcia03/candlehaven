import type { ComponentPropsWithoutRef, ElementType } from 'react'

type PanelProps<T extends ElementType> = {
  as?: T
} & ComponentPropsWithoutRef<T>

/** A block on the ground: surface background, 6 px radius. */
export function Panel<T extends ElementType = 'section'>({ as, className = '', ...rest }: PanelProps<T>) {
  const Tag: ElementType = as ?? 'section'
  return <Tag className={`rounded-base bg-surface p-4 text-ink ${className}`} {...rest} />
}

/**
 * The one block per screen that uses the candle color as its background:
 * the figure whose turn it is, the scenario in progress, the open sheet.
 */
export function HeroPanel<T extends ElementType = 'section'>({ as, className = '', ...rest }: PanelProps<T>) {
  const Tag: ElementType = as ?? 'section'
  return <Tag className={`rounded-hero bg-accent p-4 text-on-accent ${className}`} {...rest} />
}
