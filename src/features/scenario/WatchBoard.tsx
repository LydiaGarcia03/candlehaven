import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { CONDITION_EFFECTS } from '../../content/conditions.ts'
import { CONDITION_LABELS, type ConditionId } from '../../content/glossary.ts'
import { getShare } from '../../db/sync-store.ts'
import { currentTurn, endTurn, goalStanding, heroes, heroTallies, isDefeated, justArrived, roundOrder, waitsForNextRound, type CombatTurn, type Figure } from '../../rules/combat.ts'
import { ELEMENTS } from '../../rules/elements.ts'
import { scenarioResults } from '../../rules/scenario-end.ts'
import { Button } from '../../ui/Button.tsx'
import { buttonClasses } from '../../ui/buttonClasses.ts'
import { ConditionIcon } from '../../ui/ConditionIcon.tsx'
import { ElementCandle } from '../../ui/ElementCandle.tsx'
import { ForwardIcon } from '../../ui/icons.tsx'
import { HeroPanel, Panel } from '../../ui/Panel.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { itemText, itemViews, usageText } from '../character/items.ts'
import { ConnectionCandle } from '../share/ConnectionCandle.tsx'
import { ConnectionNotice } from '../share/ConnectionNotice.tsx'
import { useCombat } from './combat-context.ts'
import { monsterLabel, rankLabel, scenarioGoal, statsFor } from './content.ts'
import { EndAgreement } from './EndAgreement.tsx'
import { FightPlace } from './FightPlace.tsx'
import { useKeepScreenOn } from './device.ts'
import { GoalNotice } from './GoalNotice.tsx'
import { HappenedPanel } from './Happened.tsx'
import { HeroSheet } from './HeroSheet.tsx'
import { MonsterStatsStrip } from './MonsterStatsStrip.tsx'
import { RulesButton, RulesSheet } from './RulesSheet.tsx'
import { ResultsList, ScenarioSheet } from './ScenarioSheet.tsx'

/** The fight for whoever only follows it (image 9): everything the table sees, nothing that changes it. */
export function WatchBoard() {
  const { state, gate, monsterContext } = useCombat()
  const [open, setOpen] = useState<string>()
  const [rule, setRule] = useState<ConditionId>()
  const [character, setCharacter] = useState<string>()
  useKeepScreenOn(state.phase !== 'ended')

  if (state.phase === 'ended') {
    const victory = state.outcome === 'victory'
    return (
      <WatchFrame title={victory ? 'Vitória' : 'Derrota'}>
        <HeroPanel className="flex flex-col gap-3">
          <h2 className="font-display text-hero-name font-bold">Resultado</h2>
          <ResultsList results={scenarioResults(heroTallies(state), state.level, victory)} names={new Map(heroes(state).map((h) => [h.key, h.name]))} />
        </HeroPanel>
        <p className="text-body">A mesa ainda vai aplicar o resultado à campanha.</p>
        <HappenedPanel />
      </WatchFrame>
    )
  }

  const order = roundOrder(state)
  const current = currentTurn(state)
  const acted = (t: CombatTurn) => state.acted.includes(t.id)
  const others = order.filter((t) => t.id !== current?.id)
  const shown = [...(current ? [current] : []), ...others.filter((t) => !acted(t)), ...others.filter(acted)]
  const exhausted = heroes(state).filter((h) => h.exhausted)
  const opened = order.find((t) => t.id === open)
  const sheetHero = heroes(state).find((h) => h.key === character)
  const goal = scenarioGoal(gate, state.scenarioId, monsterContext.characterCount)

  return (
    <WatchFrame title={`Rodada ${state.round}`}>
      {state.phase === 'initiative' && <p className="text-support text-ink-soft">A mesa está escolhendo as cartas da rodada.</p>}
      {shown.map((t) => (
        <TurnRow key={t.id} turn={t} current={t.id === current?.id} acted={t.id !== current?.id && acted(t)} onOpen={() => setOpen(t.id)} />
      ))}
      {state.phase === 'turns' && <GoalNotice standing={goalStanding(state, goal)} last={endTurn(state, goal).outcome === 'victory'} />}
      {exhausted.length > 0 && <p className="text-support text-ink-soft">Fora do cenário, exaustos: {exhausted.map((h) => h.name).join(', ')}</p>}
      <div className="grid grid-cols-[repeat(6,auto)] gap-0.5">
        {ELEMENTS.map((element) => (
          <ElementCandle key={element} compact element={element} state={state.elements[element]} />
        ))}
      </div>
      <HappenedPanel />
      {opened && (
        <Sheet title={opened.kind === 'hero' ? opened.hero.name : monsterLabel(gate, opened.id)} onClose={() => setOpen(undefined)}>
          <TurnDetails
            turn={opened}
            onRule={(id) => {
              setOpen(undefined)
              setRule(id)
            }}
            onCharacter={(key) => {
              setOpen(undefined)
              setCharacter(key)
            }}
          />
        </Sheet>
      )}
      {sheetHero && <HeroSheet hero={sheetHero} onClose={() => setCharacter(undefined)} />}
      {rule && <RulesSheet ruleId={rule} onClose={() => setRule(undefined)} />}
    </WatchFrame>
  )
}

function WatchFrame({ title, children }: { title: string; children: ReactNode }) {
  const { run, state } = useCombat()
  const [sheet, setSheet] = useState(false)
  return (
    <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-3 px-screen pt-4 pb-4">
      <header className="flex flex-wrap-reverse items-end justify-end gap-x-3 gap-y-1">
        <button type="button" className="min-w-min flex-1 text-left" onClick={() => setSheet(true)} aria-haspopup="dialog">
          <h1 className="font-display text-title font-medium break-words">{title}</h1>
          <p className="text-support text-ink-soft">Cenário {state.scenarioId}, você está acompanhando</p>
          <FightPlace campaignId={run.campaignId} />
        </button>
        <div className="flex shrink-0 gap-2">
          <ConnectionCandle />
          <RulesButton />
        </div>
      </header>
      <NotLive />
      {children}
      <div className="sticky bottom-(--nav-height) z-10 mt-auto bg-ground py-2 empty:hidden">
        <EndAgreement />
      </div>
      {sheet && <ScenarioSheet onClose={() => setSheet(false)} />}
    </div>
  )
}

/** Why the fight on the screen may be old. Nothing while it is live. */
function NotLive() {
  const { run } = useCombat()
  const ended = useLiveQuery(async () => (run.campaignId ? (await getShare(run.campaignId))?.ended === true : false), [run.campaignId], false)
  if (ended) {
    return (
      <Panel className="flex flex-col gap-2">
        <p className="text-body">Você não recebe mais as mudanças desta campanha. Esta é a última versão que chegou.</p>
        <Link to={`/campanha/${run.campaignId}/compartilhar`} className={buttonClasses({ variant: 'secondary' })}>
          Ver o que fazer
        </Link>
      </Panel>
    )
  }
  return <ConnectionNotice following />
}

const conditionNames = (f: Figure) => f.conditions.map((c) => CONDITION_LABELS[c.id].toLowerCase())

/** One line per turn: name, initiative and conditions on the left, health on the right. Tap for the details. */
function TurnRow({ turn, current, acted, onOpen }: { turn: CombatTurn; current: boolean; acted: boolean; onOpen: () => void }) {
  const { state, gate } = useCombat()
  const choosing = state.phase === 'initiative'
  let name: string
  let value: number
  let unit: string
  let line: string[]
  if (turn.kind === 'hero') {
    const { hero, summons } = turn
    name = hero.name
    value = hero.hp
    unit = `/ ${hero.maxHp}`
    const ready = hero.longRest || hero.initiative !== undefined
    // The cards stay face down until everyone has chosen.
    const initiative = choosing ? (ready ? 'Cartas escolhidas' : 'Escolhendo as cartas') : hero.longRest ? 'Descanso longo' : `Iniciativa ${turn.initiative}`
    line = [initiative, ...conditionNames(hero), ...summons.map((s) => `${s.name} com ${s.hp} de vida`)]
  } else {
    name = monsterLabel(gate, turn.id)
    value = turn.standees.filter((m) => !isDefeated(m)).length
    unit = 'em jogo'
    const missing = state.monsterGroups[turn.id]?.initiative === undefined
    line = choosing ? [] : [waitsForNextRound(state, turn) ? `Age na rodada ${state.round + 1}` : missing ? 'Sem iniciativa ainda' : `Iniciativa ${turn.initiative}`]
  }
  const body = (
    <>
      <span className="min-w-0 flex-1">
        <span className={`block font-display break-words ${current ? 'text-hero-name font-bold' : 'text-name font-medium'}`}>{name}</span>
        {line.length > 0 && <span className={`block text-support font-bold ${current ? '' : 'text-accent'}`}>{line.join(', ')}</span>}
      </span>
      <span className="shrink-0 text-strong font-bold">
        <span className="font-display text-hero-name tabular-nums">{value}</span> {unit}
      </span>
    </>
  )
  const layout = 'flex w-full items-center gap-3 text-left'
  return current ? (
    <HeroPanel as="button" type="button" aria-current="step" onClick={onOpen} className={layout}>
      {body}
    </HeroPanel>
  ) : (
    <button type="button" onClick={onOpen} className={`${layout} min-h-touch rounded-base bg-surface px-4 py-3 text-ink ${acted ? 'opacity-60' : ''}`}>
      {body}
    </button>
  )
}

type OnRule = (condition: ConditionId) => void

function TurnDetails({ turn, onRule, onCharacter }: { turn: CombatTurn; onRule: OnRule; onCharacter: (heroKey: string) => void }) {
  const { state, gate, monsterContext } = useCombat()
  if (turn.kind === 'hero') {
    const { hero, summons } = turn
    const items = itemViews(gate, hero.items ?? [])
    return (
      <>
        <FigureLine figure={hero} title={`${hero.hp} / ${hero.maxHp} de vida`} onRule={onRule} />
        <p className="text-body">
          {hero.xp} de XP e {hero.coins} {hero.coins === 1 ? 'moeda' : 'moedas'} neste cenário.
        </p>
        {summons.map((s) => (
          <FigureLine key={s.key} figure={s} title={`${s.name}, invocação: ${s.hp} / ${s.maxHp} de vida`} onRule={onRule} />
        ))}
        {items.length > 0 && (
          <>
            <h3 className="text-strong font-bold">Itens levados</h3>
            <ul className="flex flex-col gap-2">
              {items.map((item) => (
                <li key={item.id}>
                  <span className="block text-body font-bold">{item.label}</span>
                  <span className="block text-support text-ink-soft">
                    {itemText(item)} {usageText(item)}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
        <Button variant="secondary" onClick={() => onCharacter(hero.key)}>
          Ver ficha e cartas
        </Button>
      </>
    )
  }
  const standees = turn.standees.filter((m) => !isDefeated(m))
  const ranks = [...new Set(standees.map((m) => m.rank))]
  return (
    <>
      {standees.map((m) => (
        <FigureLine key={m.key} figure={m} title={`${rankLabel(m.rank)} ${m.standee}: ${m.hp} / ${m.maxHp} de vida${justArrived(state, m) ? ', não age nesta rodada' : ''}`} onRule={onRule} />
      ))}
      {ranks.map((rank) => {
        const stats = statsFor(gate, turn.id, rank, monsterContext)
        return (
          stats && (
            <div key={rank} className="flex flex-col gap-2">
              <h3 className="text-strong font-bold">Atributos: {rankLabel(rank).toLowerCase()}</h3>
              <MonsterStatsStrip stats={stats} />
            </div>
          )
        )
      })}
    </>
  )
}

function FigureLine({ figure, title, onRule }: { figure: Figure; title: string; onRule: OnRule }) {
  return (
    <Panel inset className="flex flex-col gap-1">
      <p className="text-body font-bold">{title}</p>
      {figure.conditions.map((c) => (
        <button key={c.id} type="button" onClick={() => onRule(c.id)} className="flex min-h-touch w-full items-center gap-3 text-left">
          <ConditionIcon id={c.id} size="chip" />
          <span className="min-w-0 flex-1 text-support text-ink-soft">
            <b className="text-ink">{CONDITION_LABELS[c.id]}:</b> {CONDITION_EFFECTS[c.id]}
          </span>
          <ForwardIcon />
        </button>
      ))}
    </Panel>
  )
}
