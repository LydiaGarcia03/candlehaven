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
import { Panel } from '../../ui/Panel.tsx'
import { CombatFrame } from './CombatFrame.tsx'
import { useCombat } from './combat-context.ts'
import { monsterLabel } from './content.ts'
import { useKeepScreenOn } from './device.ts'

type Asking = { kind: 'hero'; key: string; card: 1 | 2 } | { kind: 'monster'; id: string }

/** Before each round: the initiative of each hero (two cards or a long rest) and of each monster type. */
export function InitiativeStep() {
  const { state, gate, act } = useCombat()
  const [asking, setAsking] = useState<Asking>()
  useKeepScreenOn(true)

  const activeHeroes = heroes(state).filter((h) => !h.exhausted)
  const monsterTypes = roundOrder(state).filter((t) => t.kind === 'monster')
  const missing = missingInitiatives(state).length

  const setCard = (hero: HeroFigure, card: 1 | 2, value: number) =>
    act(`${hero.name}: ${card === 1 ? 'iniciativa' : 'outra carta'} ${value}`, (s) => setHeroCard(s, hero.key, card, value))

  const asked = asking?.kind === 'hero' ? activeHeroes.find((h) => h.key === asking.key) : undefined

  return (
    <CombatFrame
      footer={
        <Button main disabled={missing > 0} onClick={() => act(`Começou a rodada ${state.round}`, startTurns)}>
          {missing > 0 ? `Falta${missing > 1 ? 'm' : ''} ${missing} iniciativa${missing > 1 ? 's' : ''}` : 'Começar rodada'}
        </Button>
      }
    >
      <p className="text-body">Escolham as cartas e informem a iniciativa de cada um.</p>
      {activeHeroes.map((hero) => (
        <Panel key={hero.key} className="flex flex-col gap-3">
          <h2 className="font-display text-name font-medium">{hero.name}</h2>
          {!hero.longRest && (
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" onClick={() => setAsking({ kind: 'hero', key: hero.key, card: 1 })}>
                Carta da iniciativa: {hero.initiative ?? '–'}
              </Button>
              <Button variant="secondary" onClick={() => setAsking({ kind: 'hero', key: hero.key, card: 2 })}>
                Outra carta: {hero.secondInitiative ?? '–'}
              </Button>
            </div>
          )}
          <Chip
            on={hero.longRest}
            aria-pressed={hero.longRest}
            className="self-start"
            onClick={() =>
              act(`${hero.name}: descanso longo`, (s) =>
                hero.longRest ? cancelLongRest(s, hero.key) : setHeroInitiative(s, hero.key, 'longRest'),
              )
            }
          >
            Descanso longo{hero.longRest ? ' (iniciativa 99)' : ''}
          </Chip>
        </Panel>
      ))}
      {monsterTypes.map((turn) => (
        <Panel key={turn.id} className="flex items-center justify-between gap-3">
          <h2 className="min-w-0 font-display text-name font-medium break-words">{monsterLabel(gate, turn.id)}</h2>
          <Button variant="secondary" className="shrink-0" onClick={() => setAsking({ kind: 'monster', id: turn.id })}>
            Iniciativa: {state.monsterGroups[turn.id]?.initiative ?? '–'}
          </Button>
        </Panel>
      ))}
      {monsterTypes.length === 0 && (
        <p className="text-support text-ink-soft">Nenhum monstro em jogo. Abra uma porta pelo painel do cenário, tocando em "Rodada {state.round}".</p>
      )}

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
