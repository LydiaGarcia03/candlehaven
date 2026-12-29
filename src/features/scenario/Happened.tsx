import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { getShare, recentHappenings } from '../../db/sync-store.ts'
import { Panel } from '../../ui/Panel.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { timeOf } from '../share/text.ts'
import { useMembers } from '../share/useMembers.ts'
import { useCombat } from './combat-context.ts'
import { happeningText } from './happening-text.ts'

interface Line {
  id: number
  at: number
  by: string | undefined
  text: string
}

/** The last changes that arrived from the others, in words, with who made them when it is known. */
function useHappened(limit: number): Line[] | undefined {
  const { run, state, gate } = useCombat()
  const list = useLiveQuery(() => recentHappenings(run.id, limit), [run.id, limit])
  const share = useLiveQuery(async () => (run.campaignId ? await getShare(run.campaignId) : undefined), [run.campaignId])
  const members = useMembers(share?.ended ? undefined : share?.remoteId)
  return list?.map((row) => ({
    id: row.id ?? 0,
    at: row.at,
    by: members?.find((m) => m.uid === row.by)?.name,
    text: happeningText(gate, state.scenarioId, row.what),
  }))
}

const EMPTY = 'O que a mesa fizer aparece aqui.'

function Lines({ lines }: { lines: Line[] }) {
  if (lines.length === 0) return <p className="text-support text-ink-soft">{EMPTY}</p>
  return (
    <ol className="flex flex-col gap-1.5">
      {lines.map((line) => (
        <li key={line.id} className="flex gap-3 text-body">
          <time dateTime={new Date(line.at).toISOString()} className="shrink-0 text-ink-soft tabular-nums">
            {timeOf(line.at)}
          </time>
          <span className="min-w-0 break-words">
            {line.by && <b>{line.by}: </b>}
            {line.text}
          </span>
        </li>
      ))}
    </ol>
  )
}

/** "Acabou de acontecer", for whoever only follows. */
export function HappenedPanel() {
  const lines = useHappened(8)
  if (!lines) return null
  return (
    <Panel>
      <h2 className="pb-1 font-display text-name font-bold">Acabou de acontecer</h2>
      <Lines lines={lines} />
    </Panel>
  )
}

/**
 * For whoever plays along: the last thing someone else did, in one line that is always there, so a change arriving
 * never moves the buttons under the thumb. Tap for the whole list.
 */
export function HappenedLine() {
  const lines = useHappened(20)
  const [open, setOpen] = useState(false)
  const last = lines?.[0]
  return (
    <>
      <button
        type="button"
        aria-label="Acabou de acontecer"
        aria-describedby="happened-last"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="flex min-h-touch w-full items-center rounded-base bg-surface px-4 text-left text-ink"
      >
        <span id="happened-last" role="status" className="truncate text-support">
          {last ? (
            <>
              {last.by && <b>{last.by}: </b>}
              {last.text}
            </>
          ) : (
            <span className="text-ink-soft">O que os outros fizerem aparece aqui.</span>
          )}
        </span>
      </button>
      {open && (
        <Sheet title="Acabou de acontecer" onClose={() => setOpen(false)}>
          <Lines lines={lines ?? []} />
        </Sheet>
      )}
    </>
  )
}
