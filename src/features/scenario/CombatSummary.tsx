import { archiveRun, undo } from '../../db/runs.ts'
import { heroes, heroTallies } from '../../rules/combat.ts'
import { scenarioResults } from '../../rules/scenario-end.ts'
import { Button } from '../../ui/Button.tsx'
import { HeroPanel } from '../../ui/Panel.tsx'
import { CombatFrame } from './CombatFrame.tsx'
import { useCombat } from './combat-context.ts'
import { ResultsList } from './ScenarioSheet.tsx'

/** After the end: what each hero takes. A one-off scenario applies nothing to a campaign. */
export function CombatSummary() {
  const { run, state } = useCombat()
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
      <p className="text-body">Cenário avulso: nada foi aplicado a uma campanha. Anote XP e ouro na ficha de cada personagem.</p>
      <Button variant="secondary" onClick={() => void undo(run.id)}>
        Desfazer o encerramento
      </Button>
    </CombatFrame>
  )
}
