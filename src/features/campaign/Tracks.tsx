import { MAX_CHARACTER_LEVEL, MAX_REPUTATION, MIN_REPUTATION, prosperityRange, reputationPriceChange } from '../../rules/campaign.ts'
import { Button } from '../../ui/Button.tsx'
import { Candle } from '../../ui/Candle.tsx'
import { Panel } from '../../ui/Panel.tsx'

/** So that every candle keeps a 48 px touch target on a 360 px screen. */
const CANDLES_PER_ROW = 6

/**
 * Prosperity: the level on a strip from 1 to 9 and, below, the marks of this level in candles, always in even rows.
 * Tapping an unlit candle lights it and the ones before; tapping a lit one puts it and the ones after out.
 */
export function Prosperity({ marks, onChange }: { marks: number; onChange: ((marks: number) => void) | undefined }) {
  const { level, from, to } = prosperityRange(marks)
  const slots = to === undefined ? 0 : to - from
  const lit = marks - from
  const rows = Math.ceil(slots / CANDLES_PER_ROW)
  const left = slots - lit
  return (
    <Panel className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h2 className="font-display text-name font-bold">Prosperidade {level}</h2>
        <span className="text-strong font-bold text-accent tabular-nums">{to === undefined ? 'Nível máximo' : `${lit} de ${slots} marcas`}</span>
      </div>
      <ol className="grid grid-cols-9 gap-1" aria-label={`Nível ${level} de ${MAX_CHARACTER_LEVEL}`}>
        {Array.from({ length: MAX_CHARACTER_LEVEL }, (_, i) => i + 1).map((n) => (
          <li
            key={n}
            {...(n === level ? { 'aria-current': 'step' as const } : {})}
            // A bar per level, not a box: boxes with an outline are buttons in this app.
            className={`border-t-4 pt-0.5 text-center text-small tabular-nums ${
              n === level ? 'border-accent font-bold text-accent' : n < level ? 'border-ink font-bold text-ink' : 'border-line text-ink-soft'
            }`}
          >
            {n}
          </li>
        ))}
      </ol>
      {slots > 0 && (
        <div
          className="grid"
          style={{ gridTemplateColumns: `repeat(${Math.ceil(slots / rows)}, minmax(0, 1fr))` }}
          role="group"
          aria-label={`Marcas de prosperidade: ${lit} de ${slots}`}
        >
          {Array.from({ length: slots }, (_, i) => {
            const on = i < lit
            const candle = <Candle state={on ? 'strong' : 'inert'} size={rows > 1 ? 'connection' : 'mark'} />
            if (!onChange) {
              return (
                <span key={i} className="flex items-end justify-center pt-1">
                  {candle}
                </span>
              )
            }
            return (
              <button
                key={i}
                type="button"
                aria-label={on ? `Apagar a marca ${i + 1}` : `Marcar ${i + 1}`}
                aria-pressed={on}
                onClick={() => onChange(from + (on ? i : i + 1))}
                className="flex min-h-touch items-end justify-center pt-1"
              >
                {candle}
              </button>
            )
          })}
        </div>
      )}
      <p className="text-support text-ink-soft">
        {to !== undefined && `Falta${left === 1 ? '' : 'm'} ${left} ${left === 1 ? 'marca' : 'marcas'} para o nível ${level + 1}. `}A loja tem os itens até o nível {level}, e personagens novos podem começar{' '}
        {level === 1 ? 'no nível 1' : `em qualquer nível até o ${level}`}.
      </p>
      {onChange && lit === 0 && marks > 0 && (
        <Button variant="text" className="self-start" onClick={() => onChange(marks - 1)}>
          Tirar uma marca (volta ao nível {level - 1})
        </Button>
      )}
    </Panel>
  )
}

/** Reputation on a ruler from −20 to +20, with what it does to the shop prices. */
export function Reputation({ value, onChange }: { value: number; onChange: ((value: number) => void) | undefined }) {
  const change = reputationPriceChange(value)
  const prices = change === 0 ? 'Preços normais na loja' : change < 0 ? `Itens ${-change} de ouro mais baratos` : `Itens ${change} de ouro mais caros`
  const shown = value > 0 ? `+${value}` : String(value)
  return (
    <Panel className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-name font-bold">Reputação</h2>
        <span className="text-strong font-bold text-accent tabular-nums">{shown}</span>
      </div>
      {onChange && <input
        type="range"
        min={MIN_REPUTATION}
        max={MAX_REPUTATION}
        step={1}
        value={value}
        aria-label="Reputação"
        aria-valuetext={shown}
        onChange={(event) => onChange(Number(event.target.value))}
        className="min-h-touch w-full accent-accent"
      />}
      <p className="text-support text-ink-soft">{prices}</p>
    </Panel>
  )
}
