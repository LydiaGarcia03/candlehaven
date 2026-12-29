import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback } from 'react'
import { act as saveAction, currentRun } from '../../db/runs.ts'
import { heroes, type CombatState } from '../../rules/combat.ts'
import { Screen } from '../../ui/Screen.tsx'
import { CampaignEnding } from './CampaignEnding.tsx'
import { CombatBoard } from './CombatBoard.tsx'
import { CombatContext, type CombatContextValue } from './combat-context.ts'
import { CombatSummary } from './CombatSummary.tsx'
import { useRunGate } from './content.ts'
import { InitiativeStep } from './InitiativeStep.tsx'
import { StartCombat } from './StartCombat.tsx'

const LOADING = 'loading'

/** The combat tab: start a fight, ask initiatives, play turns, or show the summary of the last one. */
export function CombatScreen() {
  const run = useLiveQuery(async () => (await currentRun()) ?? null, [], LOADING)
  if (run === LOADING) return <Loading />
  if (run === null) return <StartCombat />
  return <RunView run={run} />
}

function RunView({ run }: { run: NonNullable<Awaited<ReturnType<typeof currentRun>>> }) {
  const state = run.state
  const gate = useRunGate(run)
  const runId = run.id
  const act = useCallback((label: string, change: (s: CombatState) => CombatState) => {
    void saveAction(runId, label, change)
  }, [runId])

  if (!gate) return <Loading />
  const value: CombatContextValue = {
    run,
    state,
    gate,
    act,
    monsterContext: { level: state.level, solo: state.solo, characterCount: Math.max(1, heroes(state).length) },
  }
  return (
    <CombatContext.Provider value={value}>
      {state.phase === 'ended' ? (
        run.campaignId === undefined ? (
          <CombatSummary />
        ) : (
          <CampaignEnding run={run} campaignId={run.campaignId} gate={gate} />
        )
      ) : state.phase === 'initiative' ? <InitiativeStep /> : <CombatBoard />}
    </CombatContext.Provider>
  )
}

function Loading() {
  return (
    <Screen title="Combate">
      <p className="text-body text-ink-soft" role="status">
        Carregando…
      </p>
    </Screen>
  )
}
