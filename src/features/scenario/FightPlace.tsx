import { useLiveQuery } from 'dexie-react-hooks'
import { getCampaign } from '../../db/campaigns.ts'
import { FlagIcon, SwordsIcon } from '../../ui/icons.tsx'

/** Always in sight during a fight: the campaign's name, or that it is a one-off. */
export function FightPlace({ campaignId }: { campaignId: string | undefined }) {
  const name = useLiveQuery(async () => (campaignId ? (await getCampaign(campaignId))?.name : undefined), [campaignId])
  return (
    <span className="flex items-center gap-1.5 pt-0.5 text-support font-bold text-ink">
      <span className="shrink-0">{campaignId ? <FlagIcon /> : <SwordsIcon />}</span>
      <span className="min-w-0 break-words">{campaignId ? name : 'Combate avulso (modo casual)'}</span>
    </span>
  )
}
