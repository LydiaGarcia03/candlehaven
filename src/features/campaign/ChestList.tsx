import { useLiveQuery } from 'dexie-react-hooks'
import { Link, useParams } from 'react-router'
import { db } from '../../db/database.ts'
import { Screen } from '../../ui/Screen.tsx'
import { useFollowing } from '../share/following.ts'
import type { ChestRow, ChestSituation } from './chests.ts'
import { useCampaignChests } from './useCampaignChests.ts'

const GROUPS: { situation: ChestSituation; title: string }[] = [
  { situation: 'toApply', title: 'Falta aplicar' },
  { situation: 'fight', title: 'Abertos neste combate' },
  { situation: 'closed', title: 'Fechados' },
  { situation: 'applied', title: 'Abertos' },
]

/** The numbered chests of the scenarios already unlocked, by situation. A closed one shows only its number. */
export function ChestList() {
  const { campaignId = '' } = useParams()
  const chests = useCampaignChests(campaignId)
  const names = useLiveQuery(async () => {
    const characters = await db.characters.where('campaignId').equals(campaignId).toArray()
    return new Map(characters.map((c) => [c.id, c.name]))
  }, [campaignId])
  if (!chests || !names) return null

  return (
    <Screen title="Baús" subtitle="Dos cenários já liberados" back={{ to: `/campanha/${campaignId}`, label: 'Voltar à campanha' }}>
      {chests.rows.length === 0 && <p className="text-body">Nenhum baú nos cenários liberados até agora.</p>}
      {GROUPS.map(({ situation, title }) => {
        const group = chests.rows.filter((r) => r.situation === situation)
        if (group.length === 0) return null
        return (
          <section key={situation} aria-label={title} className="rounded-base bg-surface px-4 pt-3 pb-1">
            <h2 className="font-display text-name font-bold">{title}</h2>
            <ul className="divide-y divide-line">
              {group.map((row) => (
                <li key={row.id}>
                  <ChestLine row={row} campaignId={campaignId} owner={row.characterId === undefined ? undefined : names.get(row.characterId)} />
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </Screen>
  )
}

function ChestLine({ row, campaignId, owner }: { row: ChestRow; campaignId: string; owner: string | undefined }) {
  const following = useFollowing(campaignId)
  const status = { toApply: following ? 'Falta aplicar' : 'Aplicar', fight: 'Ver no combate', closed: 'Fechado', applied: owner ? `Para ${owner}` : 'Aplicado' }[row.situation]
  const body = (
    <>
      <span className="min-w-0 flex-1">
        <span className="block text-body font-bold">Baú {row.id}</span>
        <span className="block text-support text-ink-soft">Cenário {row.scenarioId}</span>
      </span>
      <span className={`text-support font-bold ${row.situation === 'closed' ? 'text-ink-soft' : 'text-accent'}`}>{status}</span>
    </>
  )
  // Opening it is up to the table.
  if (following && row.situation === 'closed') return <div className="flex min-h-hp-button items-center gap-3 py-2">{body}</div>
  return (
    <Link
      to={row.situation === 'fight' ? `/combate/bau/${row.id}` : `/campanha/${campaignId}/baus/${row.id}`}
      className="flex min-h-hp-button items-center gap-3 py-2 text-ink"
    >
      {body}
    </Link>
  )
}
