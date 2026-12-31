import { useLiveQuery } from 'dexie-react-hooks'
import { useContext, useState } from 'react'
import { campaignsOf } from '../../db/campaigns.ts'
import { archiveRun, undo } from '../../db/runs.ts'
import { heroes, heroTallies } from '../../rules/combat.ts'
import { scenarioResults } from '../../rules/scenario-end.ts'
import { Button } from '../../ui/Button.tsx'
import { HeroPanel, Panel } from '../../ui/Panel.tsx'
import { joinNames } from '../campaign/event-text.ts'
import { FollowingContext } from '../share/following.ts'
import { CombatFrame } from './CombatFrame.tsx'
import { useCombat } from './combat-context.ts'
import { OneOffEnding } from './OneOffEnding.tsx'
import { ResultsList } from './ScenarioSheet.tsx'

/**
 * After the end of a one-off fight: what each hero takes. Nothing goes to a campaign unless the table asks, which it can
 * when campaign characters took part.
 */
export function CombatSummary() {
  const { run, state } = useCombat()
  const [into, setInto] = useState<string>()
  const followed = useContext(FollowingContext)
  const borrowed = heroes(state).flatMap((h) => h.characterId ?? [])
  const campaigns = useLiveQuery(() => campaignsOf(borrowed), [borrowed.join(' ')])?.filter((c) => !followed.has(c.id))
  const target = campaigns?.find((c) => c.id === into)
  if (target) return <OneOffEnding run={run} campaign={target} onBack={() => setInto(undefined)} />

  const victory = state.outcome === 'victory'
  const results = scenarioResults(heroTallies(state), state.level, victory)
  const names = new Map(heroes(state).map((h) => [h.key, h.name]))
  return (
    <CombatFrame
      title={victory ? 'Vitória' : 'Derrota'}
      footer={
        <Button main tone="ink" onClick={() => void archiveRun(run.id)}>
          Novo combate
        </Button>
      }
    >
      <HeroPanel className="flex flex-col gap-3">
        <h2 className="font-display text-hero-name font-bold">Resultado</h2>
        <ResultsList results={results} names={names} />
      </HeroPanel>
      {campaigns?.length === 0 && <p className="text-body">Combate avulso, no modo casual: XP, ouro e recompensas não vão para as fichas nem para as campanhas.</p>}
      {campaigns && campaigns.length > 0 && (
        <Panel className="flex flex-col gap-3">
          <h2 className="font-display text-name font-bold">Aplicar a uma campanha?</h2>
          <p className="text-body">
            O combate foi avulso, no modo casual: se não aplicar, nada muda nas fichas nem na campanha. Se aplicar, entram XP, ouro{victory ? ', marcas' : ''} e baús.
            {victory && ' O cenário e as recompensas dele só entram se a campanha ainda pode jogá-lo.'}
          </p>
          {campaigns.map((c) => (
            <div key={c.id} className="flex flex-col gap-1">
              <Button variant="secondary" onClick={() => setInto(c.id)}>
                Aplicar a {c.name}
              </Button>
              <p className="text-support text-ink-soft">
                {c.characters.length === 1 ? 'Recebe' : 'Recebem'}: {joinNames(c.characters.map((x) => x.name))}
              </p>
            </div>
          ))}
        </Panel>
      )}
      <Button variant="secondary" onClick={() => void undo(run.id)}>
        Desfazer o encerramento
      </Button>
    </CombatFrame>
  )
}
