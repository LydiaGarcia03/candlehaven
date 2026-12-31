import { useState, type ReactNode } from 'react'
import { MAX_CHARACTER_LEVEL, MAX_REPUTATION, MIN_REPUTATION, nextCheaperReputation, prosperityRange, reputationPriceChange } from '../../rules/campaign.ts'
import { MinusIcon, PencilIcon, PlusIcon } from '../../ui/icons.tsx'
import { Panel } from '../../ui/Panel.tsx'

/** Changes the track by one, always from what is saved. Undefined for whoever only follows: no pencil. */
type OnStep = ((step: -1 | 1) => void) | undefined

const LEVELS = Array.from({ length: MAX_CHARACTER_LEVEL }, (_, i) => i + 1)
/** Price changes from the dearest shop to the cheapest one: +5 to −5. */
const PRICES = Array.from({ length: reputationPriceChange(MIN_REPUTATION) - reputationPriceChange(MAX_REPUTATION) + 1 }, (_, i) => reputationPriceChange(MIN_REPUTATION) - i)

const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0')

/** Prosperity: the level on a strip from 1 to 9 and how many marks it has. */
export function Prosperity({ marks, onStep }: { marks: number; onStep: OnStep }) {
  const { level, from, to } = prosperityRange(marks)
  const slots = to === undefined ? undefined : to - from
  const lit = marks - from
  const left = slots === undefined ? 0 : slots - lit
  return (
    <Track
      title={`Prosperidade ${level}`}
      change="Mudar a prosperidade"
      unit="marca de prosperidade"
      value={slots === undefined ? 'Nível máximo' : `${lit} de ${slots} marcas`}
      big={
        slots === undefined ? (
          <span className="text-name">Nível máximo</span>
        ) : (
          <>
            <span className="text-hp">{lit}</span>
            <span className="text-strong">
              <span aria-hidden="true"> / {slots}</span>
              <span className="sr-only"> de {slots}</span>
            </span>
          </>
        )
      }
      onStep={onStep}
      canLose={marks > 0}
      canGain={slots !== undefined}
      strip={
        <Strip label={`Nível ${level} de ${MAX_CHARACTER_LEVEL}`} steps={LEVELS.map((n) => ({ label: String(n), look: n === level ? 'now' : n < level ? 'done' : 'ahead' }))} />
      }
    >
      {(editing) => (
        <>
          <p className="text-support text-ink-soft">
            {slots !== undefined && `Falta${left === 1 ? '' : 'm'} ${left} ${left === 1 ? 'marca' : 'marcas'} para o nível ${level + 1}. `}A loja tem os itens até o nível {level}, e personagens novos podem
            começar {level === 1 ? 'no nível 1' : `em qualquer nível até o ${level}`}.
          </p>
          {editing && lit === 0 && level > 1 && <p className="text-support">Tirar mais uma marca volta ao nível {level - 1}. No jogo, a cidade nunca perde nível: use só para corrigir.</p>}
        </>
      )}
    </Track>
  )
}

/** Reputation, from −20 to +20: the strip shows where it puts the shop prices. */
export function Reputation({ value, onStep }: { value: number; onStep: OnStep }) {
  const change = reputationPriceChange(value)
  const next = nextCheaperReputation(value)
  return (
    <Track
      title="Reputação"
      change="Mudar a reputação"
      unit="de reputação"
      value={signed(value)}
      big={<span className="text-hp">{signed(value)}</span>}
      onStep={onStep}
      canLose={value > MIN_REPUTATION}
      canGain={value < MAX_REPUTATION}
      strip={
        <div className="flex flex-col gap-1">
          <Strip label="Diferença no preço de cada item, em ouro" steps={PRICES.map((p) => ({ label: signed(p), look: p === change ? 'now' : 'ahead' }))} />
          <p className="text-small text-ink-soft" aria-hidden="true">
            Diferença no preço de cada item, em ouro
          </p>
        </div>
      }
    >
      {() => (
        <div className="text-support">
          <p>{prices(change)}</p>
          <p className="text-ink-soft">{next === undefined ? 'É o melhor preço.' : `Com ${signed(next)}: ${prices(reputationPriceChange(next)).toLowerCase()}`}</p>
        </div>
      )}
    </Track>
  )
}

const prices = (change: number) => (change === 0 ? 'Preços normais na loja' : `Itens ${Math.abs(change)} de ouro mais ${change < 0 ? 'baratos' : 'caros'}`)

interface TrackProps {
  title: string
  /** The pencil's name: "Mudar a reputação". */
  change: string
  /** What − and + move, after the number: "Tirar 1 de reputação". */
  unit: string
  value: string
  /** The value between − and +. */
  big: ReactNode
  strip: ReactNode
  onStep: OnStep
  canLose: boolean
  canGain: boolean
  children: (editing: boolean) => ReactNode
}

/**
 * A value of the campaign that changes little. It is only for reading until the pencil shows − and +, and "Pronto" hides
 * them again: nothing here changes while the page scrolls under the finger.
 */
function Track({ title, change, unit, value, big, strip, onStep, canLose, canGain, children }: TrackProps) {
  const [open, setOpen] = useState(false)
  const editing = open && onStep !== undefined
  const round = 'flex size-hp-button shrink-0 items-center justify-center rounded-full bg-ground text-ink disabled:opacity-40'
  return (
    <Panel className="flex flex-col gap-3">
      <div className="flex items-center">
        <div className="flex min-w-0 flex-1 flex-wrap items-baseline justify-between gap-x-3">
          <h2 className="font-display text-name font-bold">{title}</h2>
          {!editing && <span className="text-strong font-bold text-accent tabular-nums">{value}</span>}
        </div>
        {onStep && (
          <button
            type="button"
            onClick={() => setOpen(!editing)}
            {...(editing ? {} : { 'aria-label': change })}
            className={`-my-2.5 flex min-h-touch min-w-touch shrink-0 items-center justify-center text-strong font-bold ${editing ? 'pl-3 text-accent' : '-mr-3 text-ink'}`}
          >
            {editing ? 'Pronto' : <PencilIcon />}
          </button>
        )}
      </div>
      {strip}
      {editing && (
        <div className="flex items-center justify-between gap-2" role="group" aria-label={title}>
          <button type="button" className={round} aria-label={`Tirar 1 ${unit}`} disabled={!canLose} onClick={() => onStep(-1)}>
            <MinusIcon />
          </button>
          <p className="text-center font-display font-bold tabular-nums" aria-live="polite">
            {big}
          </p>
          <button type="button" className={round} aria-label={`Dar 1 ${unit}`} disabled={!canGain} onClick={() => onStep(1)}>
            <PlusIcon />
          </button>
        </div>
      )}
      {children(editing)}
    </Panel>
  )
}

const LOOKS = {
  now: 'border-accent font-bold text-accent',
  done: 'border-ink font-bold text-ink',
  ahead: 'border-line text-ink-soft',
} as const

/** A bar per step, not a box: boxes with an outline are buttons in this app. */
function Strip({ label, steps }: { label: string; steps: readonly { label: string; look: keyof typeof LOOKS }[] }) {
  return (
    <ol className="grid gap-1" style={{ gridTemplateColumns: `repeat(${steps.length}, minmax(0, 1fr))` }} aria-label={label}>
      {steps.map((s) => (
        <li key={s.label} {...(s.look === 'now' ? { 'aria-current': 'step' as const } : {})} className={`border-t-4 pt-0.5 text-center text-small tabular-nums ${LOOKS[s.look]}`}>
          {s.label}
        </li>
      ))}
    </ol>
  )
}
