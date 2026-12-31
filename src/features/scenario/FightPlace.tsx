import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router'
import { getCampaign } from '../../db/campaigns.ts'
import { buttonClasses } from '../../ui/buttonClasses.ts'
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

/** While setting a fight up: where it is going to be, and the way to change it. */
export function PlaceBar({ campaignName }: { campaignName: string | undefined }) {
  return (
    <div className="flex items-center gap-3 rounded-base border-2 border-outline px-3 py-1">
      <span className="shrink-0">{campaignName === undefined ? <SwordsIcon /> : <FlagIcon />}</span>
      <p className="min-w-0 flex-1">
        <span className="block text-strong font-bold break-words">{campaignName ?? 'Combate avulso'}</span>
        <span className="block text-support text-ink-soft">{campaignName === undefined ? 'Modo casual: vale só para esta partida' : 'Vale para a campanha'}</span>
      </p>
      <Link to="/combate" className={buttonClasses({ variant: 'text' })}>
        Trocar
      </Link>
    </div>
  )
}
