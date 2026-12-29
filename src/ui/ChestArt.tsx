import { useState, type CSSProperties } from 'react'
import { HoldToReveal, REVEAL_HOLD_MS } from './HoldToReveal.tsx'

const SPARKS = [
  { x: 92, delay: 0.3 },
  { x: 122, delay: 0.5 },
  { x: 178, delay: 0.4 },
  { x: 208, delay: 0.6 },
]

/**
 * Image 2: the chest with a lit candle on top, inside two rings of candlelight.
 * `opening`: while the button is held the chest rattles, its lid rises and light comes out; let go and it shuts.
 * `open`: stays open.
 */
export function ChestArt({ state = 'closed', className = 'max-w-[300px]' }: { state?: 'closed' | 'opening' | 'open'; className?: string }) {
  return (
    <svg
      viewBox="0 0 300 300"
      data-chest={state}
      className={`chest mx-auto w-full overflow-visible ${className}`}
      style={{ '--hold': `${REVEAL_HOLD_MS}ms` } as CSSProperties}
      aria-hidden="true"
    >
      <circle cx="150" cy="150" r="150" fill="var(--color-surface)" />
      <circle className="chest-glow" cx="150" cy="150" r="112" fill="var(--color-glow)" />
      <circle className="chest-glow" cx="150" cy="150" r="70" fill="var(--color-glow-in)" />
      <g className="chest-shake">
        <rect className="chest-light" x="56" y="140" width="188" height="40" fill="var(--color-flame-core)" />
        {SPARKS.map((s) => (
          <circle key={s.x} className="chest-spark" style={{ '--at': s.delay } as CSSProperties} cx={s.x} cy="160" r="4" fill="var(--color-accent)" />
        ))}
        <g className="chest-lid">
          <g transform="translate(128 46)">
            <path d="M22 -28C28 -19 31 -14 31 -9a9 9 0 0 1-18 0c0-5 4-9 9-19z" fill="var(--color-accent)" transform="translate(0 30)" />
            <path d="M22 -14c3 4 4 6 4 8a4 4 0 0 1-8 0c0-2 2-4 4-8z" fill="var(--color-flame-core)" transform="translate(0 30)" />
            <rect x="11" y="33" width="22" height="64" rx="3" fill="var(--color-ink)" />
          </g>
          <path d="M46 173v-23q0-10 10-10h188q10 0 10 10v23z" fill="var(--color-chest)" />
          <rect x="82" y="140" width="22" height="33" fill="var(--color-accent)" />
          <rect x="196" y="140" width="22" height="33" fill="var(--color-accent)" />
        </g>
        <path d="M46 172h208v78q0 10-10 10H56q-10 0-10-10z" fill="var(--color-chest)" />
        <rect x="82" y="172" width="22" height="88" fill="var(--color-accent)" />
        <rect x="196" y="172" width="22" height="88" fill="var(--color-accent)" />
        <rect x="40" y="172" width="220" height="14" fill="var(--color-accent)" />
        <path d="M134 172h32v32l-16 12-16-12z" fill="var(--color-ink)" />
        <circle cx="150" cy="188" r="5" fill="var(--color-ground)" />
        <path d="M147 190h6l2 14h-10z" fill="var(--color-ground)" />
      </g>
    </svg>
  )
}

/** A closed chest: its number, one line and "Segure para abrir", with the chest opening along with the hold. */
export function ClosedChest({ id, onOpen }: { id: string; onOpen: () => void }) {
  const [holding, setHolding] = useState(false)
  return (
    <>
      <ChestArt state={holding ? 'opening' : 'closed'} />
      <div className="flex flex-col items-center gap-2 text-center">
        <h1 className="font-display text-reveal font-medium">Baú {id}</h1>
        <p className="text-body text-ink-soft">Fechado. O conteúdo aparece quando alguém terminar o turno em cima dele ou saquear.</p>
      </div>
      <div className="mt-auto">
        <HoldToReveal label="Segure para abrir" question={`Abrir o baú ${id}?`} onReveal={onOpen} onHoldChange={setHolding} />
      </div>
    </>
  )
}
