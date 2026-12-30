import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback } from 'react'
import { act as saveAction, currentRun, type ActionLabel } from '../../db/runs.ts'
import { heroes, type CombatState } from '../../rules/combat.ts'
import { Screen } from '../../ui/Screen.tsx'
import { useFollowing } from '../share/following.ts'
import { CampaignEnding } from './CampaignEnding.tsx'
import { ChooseCombat } from './ChooseCombat.tsx'
import { CombatBoard } from './CombatBoard.tsx'
import { CombatContext, type CombatContextValue } from './combat-context.ts'
import { CombatSummary } from './CombatSummary.tsx'
import { useRunGate } from './content.ts'
import { InitiativeStep } from './InitiativeStep.tsx'
import { WatchBoard } from './WatchBoard.tsx'

const LOADING = 'loading'

/** The combat tab: choose where to fight, ask initiatives, play turns, or show the summary of the last one. */
export function CombatScreen() {
  const run = useLiveQuery(async () => (await currentRun()) ?? null, [], LOADING)
  if (run === LOADING) return <Loading />
  if (run === null) return <ChooseCombat />
  return <RunView run={run} />
}

function RunView({ run }: { run: NonNullable<Awaited<ReturnType<typeof currentRun>>> }) {
  const state = run.state
  const gate = useRunGate(run)
  const runId = run.id
  const following = useFollowing(run.campaignId)
  const act = useCallback((label: ActionLabel, change: (s: CombatState) => CombatState, group?: string) => {
    if (!following) void saveAction(runId, label, change, undefined, group)
  }, [runId, following])

  if (!gate) return <Loading />
  // A one-off fight has a campaign only once the table applied it to one.
  const endedIn = run.campaignId ?? run.applied?.campaignId
  const value: CombatContextValue = {
    run,
    state,
    gate,
    act,
    following,
    monsterContext: { level: state.level, solo: state.solo, characterCount: Math.max(1, heroes(state).length) },
  }
  return (
    <CombatContext.Provider value={value}>
      {following && !run.applied ? (
        <WatchBoard />
      ) : state.phase === 'ended' ? (
        endedIn === undefined ? <CombatSummary /> : <CampaignEnding run={run} campaignId={endedIn} gate={gate} />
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
