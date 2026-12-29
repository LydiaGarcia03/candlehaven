import { CONDITION_EFFECTS, TRACKING_REMINDER } from '../../content/conditions.ts'
import { CONDITION_LABELS, type ConditionId } from '../../content/glossary.ts'
import { currentTurn, setCondition, type Figure } from '../../rules/combat.ts'
import { Button } from '../../ui/Button.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { useCombat } from './combat-context.ts'
import { figureName } from './content.ts'

/** Tapping a condition: what it does, how long it lasts, the whole rule and the button to remove it. */
export function ConditionSheet({ figure, condition, onClose, onRule }: { figure: Figure; condition: ConditionId; onClose: () => void; onRule: () => void }) {
  const { act, gate, state } = useCombat()
  const active = figure.conditions.find((c) => c.id === condition)
  const name = figureName(gate, figure)
  const turn = currentTurn(state)
  const acting =
    turn !== undefined &&
    (turn.kind === 'hero' ? [turn.hero.key, ...turn.summons.map((s) => s.key)] : turn.standees.map((m) => m.key)).includes(figure.key)
  const duration =
    active?.turnEndsLeft === undefined
      ? 'Fica até ser removida.'
      : active.turnEndsLeft === 1 && acting
        ? 'Termina no fim deste turno.'
        : 'Termina no fim do próximo turno.'

  return (
    <Sheet
      title={`${CONDITION_LABELS[condition]}: ${name}`}
      onClose={onClose}
      footer={
        active && (
          <Button
            main
            variant="secondary"
            onClick={() => {
              act(`${name}: sem ${CONDITION_LABELS[condition]}`, (s) => setCondition(s, figure.key, condition, false))
              onClose()
            }}
          >
            Remover {CONDITION_LABELS[condition]}
          </Button>
        )
      }
    >
      <p className="text-body">{CONDITION_EFFECTS[condition]}</p>
      {active && <p className="text-body font-bold">{duration}</p>}
      {state.mode === 'tracking' && <p className="text-support text-ink-soft">{TRACKING_REMINDER}</p>}
      <Button variant="text" className="self-start" onClick={onRule}>
        Ver a regra completa
      </Button>
    </Sheet>
  )
}
