import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState, type ReactNode } from 'react'
import { undoCount, undoStep } from '../../db/runs.ts'
import { getShare } from '../../db/sync-store.ts'
import { RoundLink } from '../../ui/Screen.tsx'
import { StickyFooter } from '../../ui/StickyFooter.tsx'
import { ConnectionCandle } from '../share/ConnectionCandle.tsx'
import { ConnectionNotice } from '../share/ConnectionNotice.tsx'
import { useCombat } from './combat-context.ts'
import { HappenedLine } from './Happened.tsx'
import { ScenarioSheet } from './ScenarioSheet.tsx'

/**
 * The combat frame: "Rodada 3" (tap opens the scenario panel, with the way back to the campaign),
 * scenario and level, Desfazer and Regras on the right. The footer stays fixed at the bottom.
 */
export function CombatFrame({ title, children, footer }: { title?: string; children: ReactNode; footer?: ReactNode }) {
  const { run, state, gate } = useCombat()
  const [sheet, setSheet] = useState(false)
  const [undone, setUndone] = useState('')
  const steps = useLiveQuery(() => undoCount(run.id), [run.id], 0)
  useEffect(() => {
    if (!undone) return
    const timer = setTimeout(() => setUndone(''), 7000)
    return () => clearTimeout(timer)
  }, [undone])
  const shared = useLiveQuery(async () => {
    const share = run.campaignId ? await getShare(run.campaignId) : undefined
    return share !== undefined && !share.ended
  }, [run.campaignId], false)
  const scenario = gate.scenario(state.scenarioId)

  return (
    <div className="flex flex-1 flex-col">
      <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-3.5 px-screen pt-4 pb-6">
        {/* With the largest text the candle may not fit beside the title: then the buttons go above it.
            Reversed lines: "end" is the top. */}
        <header className="flex flex-wrap-reverse items-end justify-end gap-x-3 gap-y-1">
          <button type="button" className="min-w-min flex-1 text-left" onClick={() => setSheet(true)} aria-haspopup="dialog">
            <h1 className="font-display text-title font-medium whitespace-nowrap">{title ?? `Rodada ${state.round}`}</h1>
            <p className="text-support text-ink-soft">
              Cenário {state.scenarioId}
              {scenario.locked ? '' : `, ${scenario.content.name}`}, nível {state.level}
            </p>
          </button>
          <div className="flex shrink-0 gap-2">
            {shared && <ConnectionCandle />}
            <button
              type="button"
              aria-label="Desfazer"
              disabled={steps === 0}
              onClick={() => void undoStep(run.id).then((r) => setUndone(!r ? '' : r.done ? `Desfeito: ${r.label}` : `Não deu para desfazer “${r.label}”: a mesa já mudou isso depois.`))}
              className="flex size-touch items-center justify-center rounded-full bg-surface text-ink disabled:opacity-40"
            >
              <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 14L4 9l5-5" />
                <path d="M4 9h10a6 6 0 0 1 0 12h-3" />
              </svg>
            </button>
            <RoundLink to="/regras" label="Regras">
              <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 6c-2-1.5-5-2-8-2v15c3 0 6 .5 8 2 2-1.5 5-2 8-2V4c-3 0-6 .5-8 2zM12 6v15" />
              </svg>
            </RoundLink>
          </div>
        </header>
        {shared && <ConnectionNotice />}
        {shared && <HappenedLine />}
        <p className="sr-only" role="status">
          {undone}
        </p>
        {undone && (
          <p className="text-support text-ink-soft" aria-hidden="true">
            {undone}
          </p>
        )}
        {children}
      </div>
      {footer && <StickyFooter>{footer}</StickyFooter>}
      {sheet && <ScenarioSheet onClose={() => setSheet(false)} />}
    </div>
  )
}
