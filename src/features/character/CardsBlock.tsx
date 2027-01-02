import type { ReactNode } from 'react'
import { ForwardIcon } from '../../ui/icons.tsx'

/** What a block of cards on the sheet shows: the pile, its name and two lines. */
export function CardsBlockText({ pile, title, children }: { pile: string; title: string; children: ReactNode }) {
  return (
    <span className="flex items-center gap-3 rounded-base bg-surface py-3 pr-4 pl-3 text-left text-ink">
      <CardPile text={pile} />
      <span className="min-w-0 flex-1">
        <span className="block font-display text-name font-bold break-words">{title}</span>
        {children}
      </span>
      <span className="shrink-0 text-accent">
        <ForwardIcon />
      </span>
    </span>
  )
}

function CardPile({ text }: { text: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 64 60" width="64" height="60" className="shrink-0">
      <rect x="8" y="10" width="30" height="42" rx="4" className="fill-outline" transform="rotate(-14 23 31)" />
      <rect x="26" y="10" width="30" height="42" rx="4" className="fill-ink-soft" transform="rotate(12 41 31)" />
      <rect x="17" y="6" width="30" height="42" rx="4" strokeWidth="2" className="fill-ink stroke-surface" />
      <text x="32" y="34" textAnchor="middle" fontSize="20" className="fill-on-accent font-display font-bold">
        {text}
      </text>
    </svg>
  )
}
