import { useState } from 'react'
import type { ConditionId } from '../../content/glossary.ts'
import {
  changeHeroTally,
  changeHp,
  currentTurn,
  damage,
  endTurn,
  goalStanding,
  hasFighters,
  isDefeated,
  justArrived,
  roundOrder,
  setElement,
  setExhausted,
  setMonsterInitiative,
  waitsForNextRound,
  type CombatTurn,
  type Figure,
  type HeroFigure,
  type SummonFigure,
} from '../../rules/combat.ts'
import { ELEMENTS, nextElementStateOnTap } from '../../rules/elements.ts'
import { ELEMENT_LABELS, ELEMENT_STATE_LABELS } from '../../content/glossary.ts'
import { Button } from '../../ui/Button.tsx'
import { Chip } from '../../ui/Chip.tsx'
import { ConditionRow } from '../../ui/ConditionIcon.tsx'
import { ElementCandle } from '../../ui/ElementCandle.tsx'
import { FoeTile } from '../../ui/FoeTile.tsx'
import { HpControl } from '../../ui/HpControl.tsx'
import { NumberPad } from '../../ui/NumberPad.tsx'
import { IconButton, MoreIcon, PersonIcon } from '../../ui/icons.tsx'
import { HeroPanel, Panel } from '../../ui/Panel.tsx'
import { usePress } from '../../ui/usePress.ts'
import { CombatFrame } from './CombatFrame.tsx'
import { useCombat } from './combat-context.ts'
import { ConditionSheet } from './ConditionSheet.tsx'
import { figureName, groupStats, monsterLabel, rankLabel, scenarioGoal } from './content.ts'
import { useHpBuzz, useKeepScreenOn } from './device.ts'
import { AttackSheet, type LastAttack } from './AttackSheet.tsx'
import { FigureSheet } from './FigureSheet.tsx'
import { GoalNotice } from './GoalNotice.tsx'
import { HeroSheet } from './HeroSheet.tsx'
import { RulesSheet } from './RulesSheet.tsx'
import { StatMark } from './StatMark.tsx'
import { useTapHp } from './tap-hp.ts'
import { OUTCOME_WORD } from './useEndAgreement.ts'

type Open = { kind: 'figure'; key: string } | { kind: 'character'; key: string } | { kind: 'attack'; key: string } | { kind: 'condition'; key: string; condition: ConditionId } | { kind: 'tally'; key: string; field: 'xp' | 'coins' }

/** A monster (`key`) that one of the type `by` summoned. */
type Arrival = { by: string; key: string }

/** The fight: the turn in the candle-colored block, the others in order, elements and "Encerrar turno". */
export function CombatBoard() {
  const { state, act, gate, monsterContext } = useCombat()
  const [open, setOpen] = useState<Open>()
  const [rule, setRule] = useState<ConditionId>()
  const [lastAttack, setLastAttack] = useState<LastAttack>()
  const [arrivals, setArrivals] = useState<Arrival[]>([])
  useKeepScreenOn(true)

  const order = roundOrder(state)
  const turn = currentTurn(state)
  const waiting = order.filter((t) => t.id !== turn?.id && !state.acted.includes(t.id))
  const done = order.filter((t) => t.id !== turn?.id && state.acted.includes(t.id))
  const lastTurn = !waiting.some((t) => hasFighters(state, t))
  const goal = scenarioGoal(gate, state.scenarioId, monsterContext.characterCount)
  const outcome = endTurn(state, goal).outcome
  const turnName = turn ? (turn.kind === 'hero' ? turn.hero.name : monsterLabel(gate, turn.id)) : ''
  /** Someone else may have just ended this same turn: then this tap changes nothing. */
  const passTurn = (withGoal?: typeof goal) =>
    act(
      (_, after) => (after.phase === 'ended' ? (after.outcome === 'victory' ? 'Vitória' : 'Derrota') : lastTurn ? `Fim da rodada ${state.round}` : `Fim do turno de ${turnName}`),
      (s) => (s.round === state.round && currentTurn(s)?.id === turn?.id ? endTurn(s, withGoal) : s),
    )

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
          <GoalNotice standing={goalStanding(state, goal)} last={outcome === 'victory'} />
          <Button main tone="ink" onClick={() => passTurn(goal)}>
            {outcome ? `Encerrar com ${OUTCOME_WORD[outcome]}` : lastTurn ? 'Encerrar rodada' : `Encerrar turno de ${turnName}`}
          </Button>
          {/* A monster brought by a rule of the scenario, or summoned and not told to the app, is only on the table. */}
          {outcome === 'victory' && (
            <Button variant="text" onClick={() => passTurn()}>
              Ainda há monstro: encerrar só a rodada
            </Button>
          )}
        </>
      }
    >
      {turn && <TurnBlock turn={turn} current arrivals={arrivals} onOpen={setOpen} />}
      {waiting.map((t) => (
        <TurnBlock key={t.id} turn={t} arrivals={arrivals} onOpen={setOpen} />
      ))}
      {done.map((t) => (
        <TurnBlock key={t.id} turn={t} acted arrivals={arrivals} onOpen={setOpen} />
      ))}

      {open?.kind === 'figure' && figure && (
        <FigureSheet
          figure={figure}
          onClose={() => setOpen(undefined)}
          // The block of the hero whose turn it is has this button already.
          onCharacter={turn?.kind === 'hero' && turn.hero.key === figure.key ? undefined : () => setOpen({ kind: 'character', key: figure.key })}
          onAttack={() => setOpen({ kind: 'attack', key: figure.key })}
          onSummoned={(key) => figure.kind === 'monster' && setArrivals((list) => [...list.filter((a) => a.key !== key), { by: figure.monsterId, key }])}
        />
      )}
      {open?.kind === 'character' && hero && <HeroSheet hero={hero} onClose={() => setOpen(undefined)} />}
      {open?.kind === 'attack' && figure && (
        <AttackSheet target={figure} last={lastAttack} onAttack={setLastAttack} onBack={() => setOpen({ kind: 'figure', key: figure.key })} onClose={() => setOpen(undefined)} />
      )}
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

function TurnBlock({ turn, current = false, acted = false, arrivals, onOpen }: { turn: CombatTurn; current?: boolean; acted?: boolean; arrivals: Arrival[]; onOpen: (open: Open) => void }) {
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
        <MonsterBlock turn={turn} current={current} arrivals={arrivals.filter((a) => a.by === turn.id)} onOpen={onOpen} />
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

function BlockTitle({ name, when, current }: { name: string; when: string; current: boolean }) {
  return (
    // With the largest text the initiative goes below the name instead of breaking its words.
    <div className="flex flex-wrap items-center justify-between gap-x-2">
      <h2 className={`min-w-min flex-1 font-display break-words ${current ? 'text-hero-name font-bold' : 'text-name font-medium'}`}>{name}</h2>
      <span className={`shrink-0 text-strong font-bold ${current ? '' : 'text-accent'}`}>{when}</span>
    </div>
  )
}

function heroInitiative(hero: HeroFigure, initiative: number) {
  return hero.longRest ? '99 · descanso longo' : `Iniciativa ${initiative}`
}

/** The hero whose turn it is, in the candle-colored block: big health, XP, coins and conditions. */
function HeroBlock({ hero, initiative, onOpen }: { hero: HeroFigure; initiative: number; onOpen: (open: Open) => void }) {
  const { act } = useCombat()
  const buzz = useHpBuzz()
  return (
    <>
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-hero-name font-bold break-words">{hero.name}</h2>
          <p className="text-strong font-bold">Iniciativa {hero.longRest ? '99' : initiative}</p>
        </div>
        <IconButton tone="onHero" aria-label={`Ficha de ${hero.name}`} onClick={() => onOpen({ kind: 'character', key: hero.key })}>
          <PersonIcon />
        </IconButton>
        <IconButton tone="onHero" aria-label={`Mais de ${hero.name}`} onClick={() => onOpen({ kind: 'figure', key: hero.key })}>
          <MoreIcon />
        </IconButton>
      </div>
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
      <div className="grid grid-cols-2 gap-2">
        <TallyChip hero={hero} field="xp" current onOpen={onOpen} />
        <TallyChip hero={hero} field="coins" current onOpen={onOpen} />
      </div>
      <Conditions figure={hero} onOpen={onOpen} />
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
      <Conditions figure={hero} onOpen={onOpen} />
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
      <Conditions figure={summon} onOpen={onOpen} />
    </div>
  )
}

function MonsterBlock({ turn, current, arrivals, onOpen }: { turn: Extract<CombatTurn, { kind: 'monster' }>; current: boolean; arrivals: Arrival[]; onOpen: (open: Open) => void }) {
  const { act, gate, monsterContext, state } = useCombat()
  const tapHp = useTapHp()
  const [asking, setAsking] = useState(false)
  const name = monsterLabel(gate, turn.id)
  const waits = waitsForNextRound(state, turn)
  const missing = !waits && state.monsterGroups[turn.id]?.initiative === undefined
  const stats = groupStats(gate, turn.standees, monsterContext)
  const arrived = state.figures.filter((f) => justArrived(state, f) && arrivals.some((a) => a.key === f.key))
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
        <BlockTitle name={name} when={waits ? `Age na rodada ${state.round + 1}` : `Iniciativa ${turn.initiative}`} current={current} />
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
      {stats.length > 0 && (
        <ul className={`-mt-2 flex flex-wrap gap-x-5 gap-y-1 text-support ${current ? '' : 'text-ink-soft'}`}>
          {stats.map(({ rank, values }) => (
            <li key={rank} className="flex flex-wrap items-center gap-x-3">
              {rankLabel(rank)}
              {values.map((v) => (
                <StatMark key={v.id} stat={v} />
              ))}
            </li>
          ))}
        </ul>
      )}
      <div className="grid grid-cols-2 gap-2">
        {turn.standees.map((m) => (
          <FoeTile
            key={m.key}
            number={m.standee}
            rank={m.rank}
            hp={m.hp}
            maxHp={m.maxHp}
            conditions={m.conditions.map((c) => c.id)}
            summoned={justArrived(state, m) ? 'now' : m.summonedRound !== undefined ? 'before' : undefined}
            onChange={(delta) => tapHp(m, delta)}
            onOpen={() => onOpen({ kind: 'figure', key: m.key })}
          />
        ))}
      </div>
      {/* Its own block may be out of sight, further down the list. */}
      <p role="status" className="text-support font-bold empty:hidden">
        {arrived.length > 0 && `Entrou em jogo: ${arrived.map((f) => figureName(gate, f)).join('; ')}`}
      </p>
      {state.round === 1 && <p className={`text-small ${current ? '' : 'text-ink-soft'}`}>Segure − ou + para repetir. Toque no meio para o menu, com condições.</p>}
    </>
  )
}

/** Active conditions as symbols. Tap explains the effect, with the button to remove it. */
function Conditions({ figure, onOpen }: { figure: Figure; onOpen: (open: Open) => void }) {
  return <ConditionRow ids={figure.conditions.map((c) => c.id)} onOpen={(condition) => onOpen({ kind: 'condition', key: figure.key, condition })} />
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
  const wounded = figures.filter((f) => !isDefeated(f) && !justArrived(state, f) && f.conditions.some((c) => c.id === 'wound') && !applied.includes(`${state.round}:${f.key}`))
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
