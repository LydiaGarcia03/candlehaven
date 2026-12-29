import type { ComponentPropsWithoutRef, ElementType } from 'react'

type PanelProps<T extends ElementType> = {
  as?: T
} & ComponentPropsWithoutRef<T>

/**
 * A block on the ground: surface background, 6 px radius.
 * `inset`: a block inside a surface (a sheet or another block), on the ground color.
 * `tight`: a one-line block whose buttons reach the edge (less padding on the right).
 */
export function Panel<T extends ElementType = 'section'>({
  as,
  className = '',
  inset = false,
  tight = false,
  ...rest
}: PanelProps<T> & { inset?: boolean; tight?: boolean }) {
  const Tag: ElementType = as ?? 'section'
  return <Tag className={`rounded-base text-ink ${tight ? 'py-2 pr-2 pl-4' : 'p-4'} ${inset ? 'bg-ground' : 'bg-surface'} ${className}`} {...rest} />
}

/**
 * The one block per screen that uses the candle color as its background:
 * the figure whose turn it is, the scenario in progress, the open sheet.
 */
export function HeroPanel<T extends ElementType = 'section'>({ as, className = '', ...rest }: PanelProps<T>) {
  const Tag: ElementType = as ?? 'section'
  return <Tag className={`rounded-hero bg-accent p-4 text-on-accent ${className}`} {...rest} />
}
