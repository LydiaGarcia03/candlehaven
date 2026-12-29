import { useState } from 'react'
import { CONDITION_LABELS, type ConditionId } from '../../content/glossary.ts'
import { isNegative } from '../../rules/conditions.ts'
import {
  changeHeroTally,
  changeHp,
  currentTurn,
  damage,
  endTurn,
  roundOrder,
  setElement,
  setExhausted,
  setMonsterInitiative,
  type CombatTurn,
  type Figure,
  type HeroFigure,
  type MonsterFigure,
  type SummonFigure,
} from '../../rules/combat.ts'
import { ELEMENTS, nextElementStateOnTap } from '../../rules/elements.ts'
import { ELEMENT_LABELS, ELEMENT_STATE_LABELS } from '../../content/glossary.ts'
import { Button } from '../../ui/Button.tsx'
import { Chip } from '../../ui/Chip.tsx'
import { ElementCandle } from '../../ui/ElementCandle.tsx'
import { FoeTile } from '../../ui/FoeTile.tsx'
import { HpControl } from '../../ui/HpControl.tsx'
import { NumberPad } from '../../ui/NumberPad.tsx'
import { IconButton, MoreIcon } from '../../ui/icons.tsx'
import { HeroPanel, Panel } from '../../ui/Panel.tsx'
import { usePress } from '../../ui/usePress.ts'
import { CombatFrame } from './CombatFrame.tsx'
import { useCombat } from './combat-context.ts'
import { ConditionSheet } from './ConditionSheet.tsx'
import { figureName, monsterLabel, statsFor, tileStat } from './content.ts'
import { useHpBuzz, useKeepScreenOn } from './device.ts'
import { AttackSheet } from './AttackSheet.tsx'
import { FigureSheet } from './FigureSheet.tsx'
import { RulesSheet } from './RulesSheet.tsx'

type Open = { kind: 'figure'; key: string } | { kind: 'attack'; key: string } | { kind: 'condition'; key: string; condition: ConditionId } | { kind: 'tally'; key: string; field: 'xp' | 'coins' }

/** The fight: the turn in the candle-colored block, the others in order, elements and "Encerrar turno". */
export function CombatBoard() {
  const { state, act, gate } = useCombat()
  const [open, setOpen] = useState<Open>()
  const [rule, setRule] = useState<ConditionId>()
  useKeepScreenOn(true)

  const order = roundOrder(state)
  const turn = currentTurn(state)
  const waiting = order.filter((t) => t.id !== turn?.id && !state.acted.includes(t.id))
  const done = order.filter((t) => t.id !== turn?.id && state.acted.includes(t.id))
  const lastTurn = waiting.length === 0
  const turnName = turn ? (turn.kind === 'hero' ? turn.hero.name : monsterLabel(gate, turn.id)) : ''

  const figure = open ? state.figures.find((f) => f.key === open.key) : undefined
  const hero = figure?.kind === 'hero' ? figure : undefined

  return (
    <CombatFrame
      footer={
        <>
          <div className="grid grid-cols-[repeat(6,auto)] gap-0.5">
            {ELEMENTS.map((element) => (
              <ElementCandle
                key={element}
                compact
                element={element}
                state={state.elements[element]}
                onTap={() => {
                  const next = nextElementStateOnTap(state.elements[element])
                  act(`${ELEMENT_LABELS[element]}: ${ELEMENT_STATE_LABELS[next].toLowerCase()}`, (s) => setElement(s, element, next))
                }}
              />
            ))}
          </div>
          {/* Someone else may have just ended this same turn: then this tap changes nothing. */}
          <Button main tone="ink" disabled={!turn} onClick={() => act(lastTurn ? `Fim da rodada ${state.round}` : `Fim do turno de ${turnName}`, (s) => (s.round === state.round && currentTurn(s)?.id === turn?.id ? endTurn(s) : s))}>
            {lastTurn ? 'Encerrar rodada' : `Encerrar turno de ${turnName}`}
          </Button>
        </>
      }
    >
      {turn && <TurnBlock turn={turn} current onOpen={setOpen} />}
      {waiting.map((t) => (
        <TurnBlock key={t.id} turn={t} onOpen={setOpen} />
      ))}
      {done.map((t) => (
        <TurnBlock key={t.id} turn={t} acted onOpen={setOpen} />
      ))}

      {open?.kind === 'figure' && figure && <FigureSheet figure={figure} onClose={() => setOpen(undefined)} />}
      {open?.kind === 'attack' && figure && <AttackSheet attacker={figure} onClose={() => setOpen(undefined)} />}
      {open?.kind === 'condition' && figure && (
        <ConditionSheet
          figure={figure}
          condition={open.condition}
          onClose={() => setOpen(undefined)}
          onRule={() => {
            setOpen(undefined)
            setRule(open.condition)
          }}
        />
      )}
      {rule && <RulesSheet ruleId={rule} onClose={() => setRule(undefined)} />}
      {open?.kind === 'tally' && hero && (
        <NumberPad
          title={`${hero.name}: ${open.field === 'xp' ? 'XP' : 'moedas'}`}
          initial={hero[open.field]}
          min={0}
          confirmLabel={(n) => `${open.field === 'xp' ? 'XP' : 'Moedas'} ${n}`}
          onClose={() => setOpen(undefined)}
          onConfirm={(n) => {
            act(`${hero.name}: ${open.field === 'xp' ? 'XP' : 'moedas'} ${n}`, (s) => changeHeroTally(s, hero.key, open.field, n - hero[open.field]))
            setOpen(undefined)
          }}
        />
      )}
    </CombatFrame>
  )
}

function TurnBlock({ turn, current = false, acted = false, onOpen }: { turn: CombatTurn; current?: boolean; acted?: boolean; onOpen: (open: Open) => void }) {
  // A hero whose turn it is not fits in one line: name, initiative and health.
  const row = turn.kind === 'hero' && !current
  const className = `flex flex-col ${row ? 'gap-2' : 'gap-3'} ${acted ? 'opacity-60' : ''}`
  const body = (
    <>
      {turn.kind === 'hero' ? (
        <>
          {turn.summons.map((summon) => (
            <SummonRow key={summon.key} summon={summon} current={current} onOpen={onOpen} />
          ))}
          {current ? (
            <HeroBlock hero={turn.hero} initiative={turn.initiative} onOpen={onOpen} />
          ) : (
            <HeroRow hero={turn.hero} initiative={turn.initiative} onOpen={onOpen} />
          )}
        </>
      ) : (
        <MonsterBlock turn={turn} current={current} onOpen={onOpen} />
      )}
      {current && <WoundReminders figures={turn.kind === 'hero' ? [turn.hero, ...turn.summons] : turn.standees} />}
    </>
  )
  return current ? (
    <HeroPanel className={className} aria-current="step">
      {body}
    </HeroPanel>
  ) : (
    <Panel tight={row} className={className}>
      {body}
    </Panel>
  )
}

function BlockTitle({ name, initiative, current, onMore }: { name: string; initiative: number | string; current: boolean; onMore?: () => void }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <h2 className={`min-w-0 flex-1 font-display break-words ${current ? 'text-hero-name font-bold' : 'text-name font-medium'}`}>{name}</h2>
      <span className={`shrink-0 text-strong font-bold ${current ? '' : 'text-accent'}`}>Iniciativa {initiative}</span>
      {onMore && (
        <IconButton tone={current ? 'onHero' : 'ground'} aria-label={`Mais de ${name}`} onClick={onMore}>
          <MoreIcon />
        </IconButton>
      )}
    </div>
  )
}

function heroInitiative(hero: HeroFigure, initiative: number) {
  return hero.longRest ? '99 · descanso longo' : `Iniciativa ${initiative}`
}

/** The hero whose turn it is, in the candle-colored block: big health, conditions, XP, coins and, with calculation, "Atacar". */
function HeroBlock({ hero, initiative, onOpen }: { hero: HeroFigure; initiative: number; onOpen: (open: Open) => void }) {
  const { act, state } = useCombat()
  const buzz = useHpBuzz()
  return (
    <>
      <BlockTitle name={hero.name} initiative={hero.longRest ? '99' : initiative} current onMore={() => onOpen({ kind: 'figure', key: hero.key })} />
      <HpControl
        name={hero.name}
        value={hero.hp}
        max={hero.maxHp}
        size="turn"
        onChange={(delta) => {
          buzz()
          act(`${hero.name}: ${delta > 0 ? '+1' : '−1'} de vida`, (s) => changeHp(s, hero.key, delta))
        }}
        atZero={
          <Button tone="ground" onClick={() => act(`${hero.name}: exausto`, (s) => setExhausted(s, hero.key, true))}>
            Exausto
          </Button>
        }
      />
      <div className="flex flex-wrap gap-2">
        <ConditionChips figure={hero} onOpen={onOpen} />
        <TallyChip hero={hero} field="xp" current onOpen={onOpen} />
        <TallyChip hero={hero} field="coins" current onOpen={onOpen} />
      </div>
      {state.mode === 'calculated' && (
        <Button tone="ground" onClick={() => onOpen({ kind: 'attack', key: hero.key })}>
          Atacar
        </Button>
      )}
    </>
  )
}

/** A hero whose turn it is not: one line. The name opens the hero's panel (damage, healing, conditions, XP). */
function HeroRow({ hero, initiative, onOpen }: { hero: HeroFigure; initiative: number; onOpen: (open: Open) => void }) {
  const { act } = useCombat()
  const buzz = useHpBuzz()
  return (
    <>
      <div className="flex items-center gap-2">
        <button type="button" className="min-h-touch min-w-0 flex-1 text-left" onClick={() => onOpen({ kind: 'figure', key: hero.key })}>
          <span className="block font-display text-name font-medium break-words">{hero.name}</span>
          <span className="block text-small text-ink-soft">{heroInitiative(hero, initiative)}</span>
        </button>
        <HpControl
          name={hero.name}
          value={hero.hp}
          max={hero.maxHp}
          size="row"
          onChange={(delta) => {
            buzz()
            act(`${hero.name}: ${delta > 0 ? '+1' : '−1'} de vida`, (s) => changeHp(s, hero.key, delta))
          }}
        />
      </div>
      {hero.conditions.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <ConditionChips figure={hero} onOpen={onOpen} />
        </div>
      )}
      {hero.hp <= 0 && (
        <Button tone="ink" onClick={() => act(`${hero.name}: exausto`, (s) => setExhausted(s, hero.key, true))}>
          Exausto
        </Button>
      )}
    </>
  )
}

function SummonRow({ summon, current, onOpen }: { summon: SummonFigure; current: boolean; onOpen: (open: Open) => void }) {
  const { act, state } = useCombat()
  return (
    <div className={`flex flex-col gap-2 rounded-base p-3 ${current ? 'bg-ink' : 'bg-ground'}`}>
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          <h3 className={`font-display text-name font-medium break-words ${current ? 'text-on-accent' : ''}`}>{summon.name}</h3>
          <span className={`text-small font-bold ${current ? 'text-on-accent' : 'text-ink-soft'}`}>
            {summon.summonedRound === state.round ? 'Invocada nesta rodada: não age' : 'Invocação'}
          </span>
        </div>
        <IconButton tone={current ? 'onHero' : 'ground'} aria-label={`Mais de ${summon.name}`} onClick={() => onOpen({ kind: 'figure', key: summon.key })}>
          <MoreIcon />
        </IconButton>
      </div>
      <div className={current ? 'text-on-accent' : ''}>
        <HpControl
          name={summon.name}
          value={summon.hp}
          max={summon.maxHp}
          onChange={(delta) => act(`${summon.name}: ${delta > 0 ? '+1' : '−1'} de vida`, (s) => (delta < 0 ? damage(s, summon.key, 1) : changeHp(s, summon.key, 1)))}
        />
      </div>
      {(summon.conditions.length > 0 || (current && state.mode === 'calculated' && summon.summonedRound < state.round)) && (
        <div className="flex flex-wrap gap-2">
          <ConditionChips figure={summon} onOpen={onOpen} />
          {current && state.mode === 'calculated' && summon.summonedRound < state.round && (
            <Chip onClick={() => onOpen({ kind: 'attack', key: summon.key })} className="border-on-accent text-on-accent">
              Atacar
            </Chip>
          )}
        </div>
      )}
    </div>
  )
}

function MonsterBlock({ turn, current, onOpen }: { turn: Extract<CombatTurn, { kind: 'monster' }>; current: boolean; onOpen: (open: Open) => void }) {
  const { act, gate, monsterContext, state } = useCombat()
  const buzz = useHpBuzz()
  const [asking, setAsking] = useState(false)
  const name = monsterLabel(gate, turn.id)
  const missing = state.monsterGroups[turn.id]?.initiative === undefined
  const first = turn.standees[0]
  return (
    <>
      {missing ? (
        <div className="flex items-center justify-between gap-3">
          <h2 className="min-w-0 font-display text-name font-medium break-words">{name}</h2>
          <Button className="shrink-0" tone={current ? 'ground' : 'ink'} onClick={() => setAsking(true)}>
            Informar iniciativa
          </Button>
        </div>
      ) : (
        <BlockTitle name={name} initiative={turn.initiative} current={current} />
      )}
      {asking && (
        <NumberPad
          title={`${name}: iniciativa`}
          confirmLabel={(n) => `Iniciativa ${n}`}
          onClose={() => setAsking(false)}
          onConfirm={(n) => {
            act(`${name}: iniciativa ${n}`, (s) => setMonsterInitiative(s, turn.id, n))
            setAsking(false)
          }}
        />
      )}
      <div className="grid grid-cols-3 gap-2">
        {turn.standees.map((m) => (
          <div key={m.key} className="flex flex-col gap-1">
            <FoeTile
              number={m.standee}
              elite={m.rank !== 'normal'}
              hp={m.hp}
              stat={m.rank === 'boss' ? 'Chefe' : tileStat(statsFor(gate, m.monsterId, m.rank, monsterContext))}
              onHit={() => {
                buzz()
                act(`${figureName(gate, m)}: −1 de vida${m.hp <= 1 ? ', derrotado' : ''}`, (s) => damage(s, m.key, 1))
              }}
              onOpen={() => onOpen({ kind: 'figure', key: m.key })}
            />
            <MonsterConditions monster={m} onOpen={onOpen} />
          </div>
        ))}
      </div>
      {state.round === 1 && <p className={`text-small ${current ? '' : 'text-ink-soft'}`}>Toque para tirar 1 de vida. Segure para abrir.</p>}
      {current && state.mode === 'calculated' && first && (
        // One button for the group: who attacks is chosen in the panel.
        <Button tone="ground" onClick={() => onOpen({ kind: 'attack', key: first.key })}>
          Atacar
        </Button>
      )}
    </>
  )
}

/** Conditions under a monster tile: small, written out, negative ones in their own color. */
function MonsterConditions({ monster, onOpen }: { monster: MonsterFigure; onOpen: (open: Open) => void }) {
  if (monster.conditions.length === 0) return null
  return (
    <div className="flex flex-wrap gap-1">
      {monster.conditions.map((c) => (
        <button
          key={c.id}
          type="button"
          onClick={() => onOpen({ kind: 'condition', key: monster.key, condition: c.id })}
          className={`min-h-touch rounded-base px-2 text-small font-bold ${isNegative(c.id) ? 'bg-poison text-on-poison' : 'bg-ink text-on-accent'}`}
        >
          {CONDITION_LABELS[c.id]}
        </button>
      ))}
    </div>
  )
}

/** Active conditions, filled. Tap explains the effect, with the button to remove it. */
function ConditionChips({ figure, onOpen }: { figure: Figure; onOpen: (open: Open) => void }) {
  return figure.conditions.map((c) => (
    <Chip key={c.id} on tone={isNegative(c.id) ? 'poison' : 'ink'} onClick={() => onOpen({ kind: 'condition', key: figure.key, condition: c.id })}>
      {CONDITION_LABELS[c.id]}
    </Chip>
  ))
}

/** XP or coins: tap adds 1; hold opens the keypad to set the exact value. */
function TallyChip({ hero, field, current, onOpen }: { hero: HeroFigure; field: 'xp' | 'coins'; current: boolean; onOpen: (open: Open) => void }) {
  const { act } = useCombat()
  const label = field === 'xp' ? 'XP' : 'Moedas'
  const press = usePress({
    onPress: () => act(`${hero.name}: +1 ${field === 'xp' ? 'XP' : 'moeda'}`, (s) => changeHeroTally(s, hero.key, field, 1)),
    onHold: () => onOpen({ kind: 'tally', key: hero.key, field }),
  })
  return (
    <Chip onHero={current} aria-label={`${label} ${hero[field]}. Toque para somar 1, segure para corrigir.`} className="no-callout" {...press}>
      {label} {hero[field]}
    </Chip>
  )
}

/** Ferimento: 1 damage at the start of the figure's turn. A reminder with one tap, never automatic. */
function WoundReminders({ figures }: { figures: Figure[] }) {
  const { act, state, gate } = useCombat()
  const [applied, setApplied] = useState<string[]>([])
  const wounded = figures.filter((f) => f.conditions.some((c) => c.id === 'wound') && !applied.includes(`${state.round}:${f.key}`))
  return wounded.map((f) => (
    <div key={f.key} className="flex items-center justify-between gap-3 rounded-base bg-ground p-3 text-ink">
      <p className="text-support">
        Ferimento: {figureName(gate, f)} sofre 1 de dano no início do turno.
      </p>
      <Button
        className="shrink-0"
        onClick={() => {
          setApplied((list) => [...list, `${state.round}:${f.key}`])
          act(`${figureName(gate, f)}: ferimento`, (s) => damage(s, f.key, 1))
        }}
      >
        Aplicar
      </Button>
    </div>
  ))
}
