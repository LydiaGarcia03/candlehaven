import type { ComponentPropsWithoutRef, ElementType } from 'react'

type PanelProps<T extends ElementType> = {
  as?: T
} & ComponentPropsWithoutRef<T>

/**
 * A block on the ground: surface background, 6 px radius.
 * `inset`: a block inside a surface (a sheet or another block), on the ground color.
 */
export function Panel<T extends ElementType = 'section'>({ as, className = '', inset = false, ...rest }: PanelProps<T> & { inset?: boolean }) {
  const Tag: ElementType = as ?? 'section'
  return <Tag className={`rounded-base p-4 text-ink ${inset ? 'bg-ground' : 'bg-surface'} ${className}`} {...rest} />
}

/**
 * The one block per screen that uses the candle color as its background:
 * the figure whose turn it is, the scenario in progress, the open sheet.
 */
export function HeroPanel<T extends ElementType = 'section'>({ as, className = '', ...rest }: PanelProps<T>) {
  const Tag: ElementType = as ?? 'section'
  return <Tag className={`rounded-hero bg-accent p-4 text-on-accent ${className}`} {...rest} />
}
