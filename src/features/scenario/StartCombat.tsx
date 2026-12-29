import { useMemo, useState } from 'react'
import { startRun } from '../../db/runs.ts'
import type { RevealRef } from '../../reveal/index.ts'
import { createCombat, openRoom, type CombatMode, type CombatState } from '../../rules/combat.ts'
import { DIFFICULTIES, MAX_LEVEL, MIN_LEVEL, recommendedLevel, type Difficulty } from '../../rules/scenario-level.ts'
import { Button } from '../../ui/Button.tsx'
import { HoldToReveal } from '../../ui/HoldToReveal.tsx'
import { NumberPad } from '../../ui/NumberPad.tsx'
import { Panel } from '../../ui/Panel.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { Segmented } from '../../ui/Segmented.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { Toggle } from '../../ui/Toggle.tsx'
import { heroMaxHp, roomMonsters, runDiscoveries, scenarioRooms, useGate, type UnknownHealth } from './content.ts'
import { AskHealth } from './AskHealth.tsx'
import { MODE_HINTS, MODE_OPTIONS } from './modes.ts'
import { IconButton, TrashIcon } from '../../ui/icons.tsx'
import { Stepper } from './Stepper.tsx'

const DIFFICULTY_LABELS: Record<Difficulty, string> = { easy: 'Fácil', normal: 'Normal', hard: 'Difícil', veryHard: 'Muito difícil' }

interface HeroDraft {
  classId: string
  name: string
  level: number
}

const MAX_HEROES = 4

/** Set up a one-off fight: scenario, heroes, difficulty and mode. */
export function StartCombat() {
  const [reveals, setReveals] = useState<RevealRef[]>([])
  const gate = useGate(useMemo(() => runDiscoveries(reveals), [reveals]))
  const [scenarioId, setScenarioId] = useState('1')
  const [heroDrafts, setHeroDrafts] = useState<HeroDraft[]>([])
  const [difficulty, setDifficulty] = useState<Difficulty>('normal')
  const [solo, setSolo] = useState(false)
  const [mode, setMode] = useState<CombatMode>('tracking')
  const [levelOverride, setLevelOverride] = useState<number>()
  const [asking, setAsking] = useState<'number' | { reveal: string } | undefined>()
  const [pending, setPending] = useState<{ state: CombatState; unknown: UnknownHealth[] }>()

  if (!gate) {
    return (
      <Screen title="Começar combate">
        <p className="text-body text-ink-soft" role="status">
          Carregando…
        </p>
      </Screen>
    )
  }

  const scenarios = gate.listScenarios()
  const classes = gate.listClasses().flatMap((c) => (c.locked ? [] : [c.content]))
  const recommended = recommendedLevel(heroDrafts.map((h) => h.level), difficulty)
  const level = levelOverride ?? recommended
  const scenario = gate.scenario(scenarioId)
  const ready = heroDrafts.length > 0 && !scenario.locked

  const addHero = (classId: string) => {
    const c = classes.find((x) => x.name === classId)
    setHeroDrafts((list) => [...list, { classId, name: c?.label ?? classId, level: 1 }])
  }
  const updateHero = (index: number, change: Partial<HeroDraft>) =>
    setHeroDrafts((list) => list.map((h, i) => (i === index ? { ...h, ...change } : h)))

  const build = (entered: Record<string, number> = {}) => {
    if (scenario.locked) return
    let state = createCombat({
      scenarioId,
      mode,
      level,
      difficulty,
      solo,
      heroes: heroDrafts.map((h) => ({
        classId: h.classId,
        name: h.name.trim() || h.classId,
        level: h.level,
        maxHp: heroMaxHp(gate, h.classId, h.level) ?? 1,
      })),
      reveals,
    })
    const ctx = { level, solo, characterCount: heroDrafts.length }
    const unknown: UnknownHealth[] = []
    for (const room of scenarioRooms(scenario.content, heroDrafts.length).filter((r) => r.initial)) {
      const prepared = roomMonsters(gate, room, ctx, entered)
      unknown.push(...prepared.unknown)
      state = openRoom(state, room.id, prepared.monsters)
    }
    if (unknown.length > 0) setPending({ state, unknown })
    else void startRun(state)
  }

  return (
    <Screen title="Começar combate" subtitle="Cenário avulso: o que for descoberto vale só para esta partida.">
      <Panel className="flex flex-col gap-3">
        <h2 className="text-strong font-bold">Cenário</h2>
        <Segmented
          label="Cenário"
          columns={1}
          options={scenarios.map((s) => ({ value: s.id, label: `${s.id}. ${s.content.name}` }))}
          value={scenarioId}
          onChange={setScenarioId}
          optionClassName="bg-ground text-ink text-left"
        />
        <Button variant="secondary" onClick={() => setAsking('number')}>
          Liberar cenário pelo número
        </Button>
        {scenario.locked && (
          <p className="text-support text-ink-soft" role="status">
            Não há cenário {scenarioId} na campanha principal. Confira o número.
          </p>
        )}
      </Panel>

      <Panel className="flex flex-col gap-3">
        <h2 className="text-strong font-bold">Heróis</h2>
        {heroDrafts.length === 0 && <p className="text-body text-ink-soft">Nenhum herói ainda. Escolha a classe do primeiro.</p>}
        {heroDrafts.map((hero, index) => (
          <div key={index} className="flex flex-col gap-2 rounded-base bg-ground p-3">
            <div className="flex items-end gap-2">
              <label className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="text-support text-ink-soft">
                  {classes.find((c) => c.name === hero.classId)?.label ?? hero.classId}: nome
                </span>
                <input
                  value={hero.name}
                  onChange={(event) => updateHero(index, { name: event.target.value })}
                  className="min-h-touch w-full rounded-base border-2 border-outline bg-sunken px-3 text-body text-ink"
                />
              </label>
              <IconButton aria-label={`Tirar ${hero.name || 'herói'}`} className="text-ink-soft" onClick={() => setHeroDrafts((list) => list.filter((_, i) => i !== index))}>
                <TrashIcon />
              </IconButton>
            </div>
            <Stepper
              label="Nível"
              value={hero.level}
              min={1}
              max={9}
              onChange={(value) => updateHero(index, { level: value })}
            />
          </div>
        ))}
        {heroDrafts.length < MAX_HEROES && (
          <div className="flex flex-col gap-2">
            <p className="text-support text-ink-soft">Adicionar herói:</p>
            <div className="grid grid-cols-2 gap-2">
              {classes.filter((c) => !heroDrafts.some((h) => h.classId === c.name)).map((c) => (
                <Button key={c.name} variant="secondary" onClick={() => addHero(c.name)}>
                  {c.label}
                </Button>
              ))}
            </div>
          </div>
        )}
      </Panel>

      <Panel className="flex flex-col gap-3">
        <h2 className="text-strong font-bold">Dificuldade</h2>
        <Segmented
          label="Dificuldade"
          columns={2}
          options={DIFFICULTIES.map((d) => ({ value: d, label: DIFFICULTY_LABELS[d] }))}
          value={difficulty}
          onChange={(value) => {
            setDifficulty(value)
            setLevelOverride(undefined)
          }}
          optionClassName="bg-ground text-ink"
        />
        <Toggle label="Solo" checked={solo} onChange={setSolo} />
        <Stepper
          label="Nível do cenário"
          value={level}
          min={MIN_LEVEL}
          max={MAX_LEVEL}
          onChange={setLevelOverride}
          note={levelOverride === undefined ? 'Calculado pelos heróis e pela dificuldade.' : `Ajustado. O calculado é ${recommended}.`}
        />
      </Panel>

      <Panel className="flex flex-col gap-3">
        <h2 className="text-strong font-bold">Modo do combate</h2>
        <Segmented label="Modo do combate" options={MODE_OPTIONS} value={mode} onChange={setMode} optionClassName="bg-ground text-ink" />
        <p className="text-support text-ink-soft">{MODE_HINTS[mode]}</p>
      </Panel>

      <div className="mt-auto pt-2">
        <Button main disabled={!ready} onClick={() => build()}>
          {heroDrafts.length === 0 ? 'Adicione um herói' : 'Começar combate'}
        </Button>
      </div>

      {asking === 'number' && (
        <NumberPad
          title="Liberar cenário"
          maxDigits={3}
          confirmLabel={(n) => `Cenário ${n}`}
          onClose={() => setAsking(undefined)}
          onConfirm={(n) => {
            const id = String(n)
            if (!gate.scenario(id).locked) {
              setScenarioId(id)
              setAsking(undefined)
            } else setAsking({ reveal: id })
          }}
        />
      )}
      {typeof asking === 'object' && (
        <Sheet title={`Cenário ${asking.reveal}`} onClose={() => setAsking(undefined)}>
          <p className="text-body">Liberado por outro cenário, baú ou evento? Revelar mostra o nome, as regras e as salas.</p>
          <HoldToReveal
            label="Segure para liberar"
            question={`Liberar o cenário ${asking.reveal}?`}
            onReveal={() => {
              const id = asking.reveal
              setAsking(undefined)
              setReveals((list) => [...list, { kind: 'scenario', id }])
              setScenarioId(id)
            }}
          />
        </Sheet>
      )}
      {pending && (
        <AskHealth
          unknown={pending.unknown}
          onClose={() => setPending(undefined)}
          onDone={(entered) => {
            setPending(undefined)
            build(entered)
          }}
        />
      )}
    </Screen>
  )
}
