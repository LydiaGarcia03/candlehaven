import { useState } from 'react'
import {
  cancelLongRest,
  heroes,
  missingInitiatives,
  roundOrder,
  setHeroCard,
  setHeroInitiative,
  setMonsterInitiative,
  startTurns,
  type HeroFigure,
} from '../../rules/combat.ts'
import { Button } from '../../ui/Button.tsx'
import { Chip } from '../../ui/Chip.tsx'
import { NumberPad } from '../../ui/NumberPad.tsx'
import { CombatFrame } from './CombatFrame.tsx'
import { useCombat } from './combat-context.ts'
import { monsterLabel, scenarioGoal } from './content.ts'
import { useKeepScreenOn } from './device.ts'

type Asking = { kind: 'hero'; key: string; card: 1 | 2 } | { kind: 'monster'; id: string }

/** Before each round: the initiative of each hero (two cards or a long rest) and of each monster type. */
export function InitiativeStep() {
  const { state, gate, act, monsterContext } = useCombat()
  const [asking, setAsking] = useState<Asking>()
  useKeepScreenOn(true)

  const activeHeroes = heroes(state).filter((h) => !h.exhausted)
  const monsterTypes = roundOrder(state).filter((t) => t.kind === 'monster')
  const missing = missingInitiatives(state).length
  const closedRooms = scenarioGoal(gate, state.scenarioId, monsterContext.characterCount).rooms.some((r) => !state.openedRooms.includes(r.id))

  const setCard = (hero: HeroFigure, card: 1 | 2, value: number) =>
    act(`${hero.name}: ${card === 1 ? 'iniciativa' : 'outra carta'} ${value}`, (s) => setHeroCard(s, hero.key, card, value))

  const asked = asking?.kind === 'hero' ? activeHeroes.find((h) => h.key === asking.key) : undefined

  return (
    <CombatFrame
      footer={
        <Button main disabled={missing > 0} onClick={() => act(`Começou a rodada ${state.round}`, (s) => (s.phase === 'initiative' ? startTurns(s) : s))}>
          {missing > 0 ? `Falta${missing > 1 ? 'm' : ''} ${missing} iniciativa${missing > 1 ? 's' : ''}` : 'Começar rodada'}
        </Button>
      }
    >
      <p className="text-support text-ink-soft">Escolham as cartas e informem a iniciativa.</p>
      <section className="flex flex-col gap-1">
        <h2 className="text-small font-bold tracking-wide text-ink-soft uppercase">Heróis · carta 1 e carta 2</h2>
        <ul className="border-t border-line">
          {activeHeroes.map((hero) => (
            <li key={hero.key} className="flex items-center gap-2 border-b border-line py-2">
              <span className="min-w-0 flex-1 font-display text-name font-medium break-words">{hero.name}</span>
              {hero.longRest ? (
                <span className="text-support text-ink-soft">Descanso longo</span>
              ) : (
                <>
                  <InitiativeBox
                    label={`Carta da iniciativa de ${hero.name}`}
                    value={hero.initiative}
                    strong
                    onClick={() => setAsking({ kind: 'hero', key: hero.key, card: 1 })}
                  />
                  <InitiativeBox label={`Outra carta de ${hero.name}`} value={hero.secondInitiative} onClick={() => setAsking({ kind: 'hero', key: hero.key, card: 2 })} />
                </>
              )}
              <Chip
                on={hero.longRest}
                aria-pressed={hero.longRest}
                aria-label={`Descanso longo de ${hero.name}`}
                className="w-14 shrink-0"
                onClick={() =>
                  act(`${hero.name}: descanso longo`, (s) => (hero.longRest ? cancelLongRest(s, hero.key) : setHeroInitiative(s, hero.key, 'longRest')))
                }
              >
                99
              </Chip>
            </li>
          ))}
        </ul>
        <p className="pt-1 text-small text-ink-soft">A primeira caixa é a carta que vale a iniciativa. “99” é o descanso longo.</p>
      </section>

      <section className="flex flex-col gap-1">
        <h2 className="text-small font-bold tracking-wide text-ink-soft uppercase">Monstros · carta de ação</h2>
        {monsterTypes.length > 0 ? (
          <ul className="border-t border-line">
            {monsterTypes.map((turn) => {
              const name = monsterLabel(gate, turn.id)
              return (
                <li key={turn.id} className="flex items-center gap-2 border-b border-line py-2">
                  <span className="min-w-0 flex-1 font-display text-name font-medium break-words">{name}</span>
                  <InitiativeBox label={`Iniciativa de ${name}`} value={state.monsterGroups[turn.id]?.initiative} onClick={() => setAsking({ kind: 'monster', id: turn.id })} />
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="text-support text-ink-soft">
            Nenhum monstro em jogo.{closedRooms && ` Abra uma porta pelo painel do cenário, tocando em "Rodada ${state.round}".`}
          </p>
        )}
      </section>

      {asking?.kind === 'hero' && asked && (
        <NumberPad
          key={`${asked.key}-${asking.card}`}
          title={`${asked.name}: ${asking.card === 1 ? 'carta da iniciativa' : 'outra carta'}`}
          confirmLabel={(n) => `Iniciativa ${n}`}
          onClose={() => setAsking(undefined)}
          onConfirm={(n) => {
            setCard(asked, asking.card, n)
            setAsking(asking.card === 1 && asked.secondInitiative === undefined ? { ...asking, card: 2 } : undefined)
          }}
        />
      )}
      {asking?.kind === 'monster' && (
        <NumberPad
          title={`${monsterLabel(gate, asking.id)}: iniciativa`}
          confirmLabel={(n) => `Iniciativa ${n}`}
          onClose={() => setAsking(undefined)}
          onConfirm={(n) => {
            act(`${monsterLabel(gate, asking.id)}: iniciativa`, (s) => setMonsterInitiative(s, asking.id, n))
            setAsking(undefined)
          }}
        />
      )}
    </CombatFrame>
  )
}

/** A number box: tap opens the keypad. Empty boxes have a dashed outline; `strong` marks the card that sets the initiative. */
function InitiativeBox({ label, value, strong = false, onClick }: { label: string; value: number | undefined; strong?: boolean; onClick: () => void }) {
  const empty = value === undefined
  return (
    <button
      type="button"
      aria-label={`${label}: ${value ?? '–'}`}
      onClick={onClick}
      className={`h-[52px] w-[60px] shrink-0 rounded-base border-2 bg-sunken font-display text-name font-bold tabular-nums ${
        empty ? 'border-dashed border-outline text-outline' : strong ? 'border-accent text-ink' : 'border-outline text-ink-soft'
      }`}
    >
      {value ?? '–'}
    </button>
  )
}
