import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import type { AbilityCardView, ClassView } from '../../reveal/index.ts'
import { cardHalf, type AreaHex, type CardLine } from './card-text.ts'
import { cardInitiative, cardLevel } from './content.ts'

/** The hand in one look: initiative, name and what each half does. Tap opens the card. */
export function CardList({ cards, onOpen }: { cards: readonly AbilityCardView[]; onOpen: (cardId: number) => void }) {
  return (
    <ul aria-label="Cartas da mão">
      {cards.map((card) => (
        <li key={card.cardId} className="border-b border-line">
          <button type="button" onClick={() => onOpen(card.cardId)} className="flex min-h-main w-full items-center gap-3 py-2 text-left text-ink">
            <CardLineText card={card} />
          </button>
        </li>
      ))}
    </ul>
  )
}

/** What a row of the list says about a card. */
export function CardLineText({ card }: { card: AbilityCardView }) {
  return (
    <>
      <span className="w-11 shrink-0 text-center font-display text-name font-bold text-accent tabular-nums">
        <span className="sr-only">Iniciativa </span>
        {cardInitiative(card)}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-2">
          <span className="min-w-0 flex-1 text-strong font-bold break-words">{card.label}</span>
          <span className="shrink-0 text-support text-ink-soft">Nível {cardLevel(card)}</span>
        </span>
        <span className="line-clamp-2 text-support text-ink-soft">
          {cardHalf(card, 'top').summary} · {cardHalf(card, 'bottom').summary}
        </span>
      </span>
    </>
  )
}

/** One card at a time: swipe sideways, or tap an initiative to jump to its card. */
export function CardCarousel({ cards, view, start }: { cards: readonly AbilityCardView[]; view: ClassView; start: number }) {
  const strip = useRef<HTMLDivElement>(null)
  const [index, setIndex] = useState(() => Math.max(0, cards.findIndex((c) => c.cardId === start)))
  const first = useRef(index)
  /** The card a tap is scrolling to: the ones passing by do not count. A finger on the strip ends it. */
  const target = useRef<number | undefined>(undefined)

  const leftOf = (i: number) => {
    const el = strip.current
    const card = el?.children[i] as HTMLElement | undefined
    const zero = el?.children[0] as HTMLElement | undefined
    return card && zero ? card.offsetLeft - zero.offsetLeft : 0
  }

  useLayoutEffect(() => {
    if (strip.current) strip.current.scrollLeft = leftOf(first.current)
  }, [])

  const jump = (i: number) => {
    setIndex(i)
    target.current = i
    const calm = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true
    strip.current?.scrollTo?.({ left: leftOf(i), behavior: calm ? 'auto' : 'smooth' })
  }

  const onScroll = () => {
    const at = strip.current?.scrollLeft ?? 0
    let nearest = 0
    for (let i = 1; i < cards.length; i++) if (Math.abs(leftOf(i) - at) < Math.abs(leftOf(nearest) - at)) nearest = i
    // At the far right the last card may not reach the left edge.
    const el = strip.current
    if (el && el.scrollWidth > el.clientWidth && at >= el.scrollWidth - el.clientWidth - 2) nearest = cards.length - 1
    if (target.current !== undefined && target.current !== nearest) return
    target.current = undefined
    setIndex(nearest)
  }

  return (
    <>
      <div ref={strip} onScroll={onScroll} onPointerDown={() => (target.current = undefined)} className="-mx-screen flex shrink-0 grow snap-x snap-mandatory scroll-px-screen gap-2.5 overflow-x-auto px-screen [scrollbar-width:none]">
        {cards.map((card) => (
          <AbilityCard key={card.cardId} card={card} view={view} />
        ))}
      </div>
      <div role="group" aria-label="Ir para a carta" className="grid grid-cols-5 gap-2">
        {cards.map((card, i) => (
          <button
            key={card.cardId}
            type="button"
            aria-label={`${card.label}, iniciativa ${cardInitiative(card)}`}
            aria-pressed={i === index}
            onClick={() => jump(i)}
            className={`min-h-touch rounded-base border-2 font-display text-main font-bold tabular-nums ${i === index ? 'border-ink bg-ink text-on-accent' : 'border-outline text-ink'}`}
          >
            {cardInitiative(card)}
          </button>
        ))}
      </div>
    </>
  )
}

/** An ability card like the printed one: top half, initiative in the middle, bottom half, in the class color. */
export function AbilityCard({ card, view }: { card: AbilityCardView; view: ClassView }) {
  // The class color comes from the game data, like the text of the card.
  const style = { '--class-color': view.color ?? 'var(--color-outline)' } as CSSProperties
  return (
    <article
      style={style}
      aria-label={card.label}
      className="flex w-[88%] shrink-0 snap-start flex-col overflow-hidden rounded-[18px] border-6 border-(--class-color) bg-ink text-on-accent"
    >
      <h3 className={`bg-(--class-color) px-3 pt-0.5 pb-2 font-display text-name font-bold break-words ${isLight(view.color) ? 'text-on-accent' : 'text-ink'}`}>{card.label}</h3>
      <Half label="Cima" lines={cardHalf(card, 'top').lines} />
      <div className="flex items-center" role="img" aria-label={`Iniciativa ${cardInitiative(card)}`}>
        <span className="h-1.5 flex-1 bg-(--class-color)" />
        <span className="flex size-[4.5rem] shrink-0 items-center justify-center rounded-full bg-ground font-display text-hp font-bold text-ink tabular-nums">{cardInitiative(card)}</span>
        <span className="h-1.5 flex-1 bg-(--class-color)" />
      </div>
      <Half label="Baixo" lines={cardHalf(card, 'bottom').lines} />
      <p className="flex justify-between gap-2 px-3 pb-2 text-small">
        <span>Nível {cardLevel(card)}</span>
        <span>Carta nº {card.cardId}</span>
      </p>
    </article>
  )
}

const LINE_LOOK = {
  main: 'font-display text-hero-name font-bold',
  sub: 'text-body font-bold',
  text: 'text-body',
  note: 'text-support',
} as const

function Half({ label, lines }: { label: string; lines: readonly CardLine[] }) {
  return (
    <section aria-label={label} className="flex flex-1 basis-auto flex-col items-center justify-center gap-1.5 px-4 py-3 text-center">
      {lines.map((line, i) =>
        line.kind === 'area' ? (
          <Area key={i} hexes={line.hexes} />
        ) : (
          <p key={i} className={`max-w-full break-words ${LINE_LOOK[line.kind]}`}>
            {line.text}
          </p>
        ),
      )}
    </section>
  )
}

const HEX = 13
const HEX_WIDTH = Math.sqrt(3) * HEX

/** The area of an attack, as drawn on the card. The filled dark hexagon is whoever attacks. */
function Area({ hexes }: { hexes: readonly AreaHex[] }) {
  // Odd rows sit half a hexagon to the right.
  const points = hexes.map((h) => ({ ...h, cx: (h.x + (Math.abs(h.y) % 2) / 2) * HEX_WIDTH, cy: h.y * 1.5 * HEX }))
  const left = Math.min(...points.map((p) => p.cx)) - HEX_WIDTH / 2 - 2
  const top = Math.min(...points.map((p) => p.cy)) - HEX - 2
  const width = Math.max(...points.map((p) => p.cx)) + HEX_WIDTH / 2 + 2 - left
  const height = Math.max(...points.map((p) => p.cy)) + HEX + 2 - top
  const targets = hexes.filter((h) => !h.self).length
  const name = `Área de ${targets} ${targets === 1 ? 'hexágono' : 'hexágonos'}${hexes.some((h) => h.self) ? ', a partir de você' : ''}`
  return (
    <svg role="img" aria-label={name} viewBox={`${left} ${top} ${width} ${height}`} width={width} height={height} className="max-w-full">
      {points.map((p, i) => (
        <polygon
          key={i}
          points={corners(p.cx, p.cy)}
          fill={p.self ? 'var(--color-on-accent)' : 'var(--color-cond-wound)'}
          stroke="var(--color-ink)"
          strokeWidth="2"
        />
      ))}
    </svg>
  )
}

function corners(cx: number, cy: number): string {
  return Array.from({ length: 6 }, (_, i) => {
    const angle = (Math.PI / 3) * i + Math.PI / 6
    return `${(cx + HEX * Math.cos(angle)).toFixed(1)},${(cy + HEX * Math.sin(angle)).toFixed(1)}`
  }).join(' ')
}

/** Whether the dark text reads better than the light one on this color (WCAG relative luminance). */
function isLight(color: string | undefined): boolean {
  if (!color || !/^#[0-9a-f]{6}$/i.test(color)) return true
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const v = Number.parseInt(color.slice(i, i + 2), 16) / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.13
}
