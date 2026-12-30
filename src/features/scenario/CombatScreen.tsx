import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useState } from 'react'
import { currentCampaign } from '../../db/campaigns.ts'
import { act as saveAction, currentRun, type ActionLabel } from '../../db/runs.ts'
import { heroes, type CombatState } from '../../rules/combat.ts'
import { Button } from '../../ui/Button.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { ConnectionCandle } from '../share/ConnectionCandle.tsx'
import { useFollowing } from '../share/following.ts'
import { CampaignEnding } from './CampaignEnding.tsx'
import { CombatBoard } from './CombatBoard.tsx'
import { CombatContext, type CombatContextValue } from './combat-context.ts'
import { CombatSummary } from './CombatSummary.tsx'
import { useRunGate } from './content.ts'
import { InitiativeStep } from './InitiativeStep.tsx'
import { StartCombat } from './StartCombat.tsx'
import { WatchBoard } from './WatchBoard.tsx'

const LOADING = 'loading'

/** The combat tab: start a fight, ask initiatives, play turns, or show the summary of the last one. */
export function CombatScreen() {
  const run = useLiveQuery(async () => (await currentRun()) ?? null, [], LOADING)
  if (run === LOADING) return <Loading />
  if (run === null) return <NoFight />
  return <RunView run={run} />
}

/** No fight: set one up, or, following a campaign, wait for the table's. */
function NoFight() {
  const campaignId = useLiveQuery(async () => (await currentCampaign())?.id ?? null, [])
  const following = useFollowing(campaignId ?? undefined)
  const [alone, setAlone] = useState(false)
  if (campaignId === undefined) return <Loading />
  if (!following || alone) return <StartCombat />
  return (
    <Screen title="Combate" subtitle="Você está acompanhando" actions={<ConnectionCandle />}>
      <p className="text-body">A mesa não está em combate agora. Quando começar um cenário, ele aparece aqui.</p>
      <Button variant="secondary" onClick={() => setAlone(true)}>
        Jogar um cenário avulso
      </Button>
    </Screen>
  )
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
