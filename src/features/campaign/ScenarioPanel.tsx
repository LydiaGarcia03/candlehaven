import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router'
import { activeRun } from '../../db/runs.ts'
import { buttonClasses } from '../../ui/buttonClasses.ts'
import { Sheet } from '../../ui/Sheet.tsx'
import { ScenarioBadge } from './ScenarioBadge.tsx'
import type { ScenarioRow } from './scenarios.ts'

export interface ScenarioPanelProps {
  campaignId: string
  row: ScenarioRow
  /** As in the scenario book; undefined when the book we have misses the page. */
  goal: string | undefined
  following: boolean
  onClose: () => void
}

/** One scenario of the list: its goal and, for who plays, the fight. A scenario already won is played again as a casual one. */
export function ScenarioPanel({ campaignId, row, goal, following, onClose }: ScenarioPanelProps) {
  const run = useLiveQuery(async () => (await activeRun()) ?? null)
  const play = !following && row.situation !== 'blocked' && run !== undefined
  return (
    <Sheet title={row.name} onClose={onClose}>
      <div className="flex items-center gap-3">
        <ScenarioBadge id={row.id} look={row.situation} />
        <p className="min-w-0 flex-1 text-body">{row.note}</p>
      </div>
      <div>
        <h3 className="text-support font-bold text-ink-soft">Objetivo</h3>
        <p className="text-body whitespace-pre-line">{goal ?? 'Está no livro de cenários. O app ainda não tem o deste cenário.'}</p>
      </div>
      {play && run && (
        <>
          <p className="text-support text-ink-soft">Já há um combate em andamento. Encerrem antes de começar outro.</p>
          <Link to="/combate" className={buttonClasses({ variant: 'secondary' })}>
            Ir para o combate
          </Link>
        </>
      )}
      {play && !run && row.situation === 'open' && (
        <Link to={`/campanha/${campaignId}/combate?cenario=${row.id}`} className={buttonClasses({ main: true })}>
          Começar combate
        </Link>
      )}
      {play && !run && row.situation === 'won' && (
        <>
          <Link to={`/combate/avulso?cenario=${row.id}&campanha=${campaignId}`} className={buttonClasses({ variant: 'secondary' })}>
            Jogar no modo casual
          </Link>
          <p className="text-support text-ink-soft">De novo, ele dá só XP, ouro, marcas e baús.</p>
        </>
      )}
    </Sheet>
  )
}
