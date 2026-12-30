import { useState } from 'react'
import { Navigate, useParams } from 'react-router'
import { updateCampaign } from '../../db/campaigns.ts'
import { canTakeBack, donate, donatedNow, undoDonation } from '../../db/city.ts'
import { DONATION, DONATION_BLESSINGS, DONATIONS_GOAL } from '../../rules/city.ts'
import { Button } from '../../ui/Button.tsx'
import { Candle } from '../../ui/Candle.tsx'
import { Panel } from '../../ui/Panel.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { Stepper } from '../scenario/Stepper.tsx'
import { useFollowing } from '../share/following.ts'
import { blessingLine } from './event-text.ts'
import { usePendingRun, useVisit } from './useVisit.ts'

/** Donations to the sanctuary: 10 gold per character and visit. What the total unlocks shows only when it happens. */
export function SanctuaryScreen() {
  const { campaignId = '' } = useParams()
  const visit = useVisit(campaignId)
  const run = usePendingRun(campaignId)
  const following = useFollowing(campaignId)
  const [fixing, setFixing] = useState(false)
  const home = `/campanha/${campaignId}`
  if (visit === null) return <Navigate to={home} replace />
  if (!visit || run === undefined) return null
  if (run || !visit.played) return <Navigate to={home} replace />
  const { campaign, characters } = visit
  const blessed = characters.filter((c) => (c.blessings ?? 0) > 0)

  return (
    <Screen title="Santuário" subtitle="Uma doação por pessoa, a cada visita" back={{ to: `${home}/cidade`, label: 'Voltar à cidade' }}>
      <Panel className="flex flex-col divide-y divide-line py-2">
        {characters.length === 0 && <p className="py-2 text-body">Nenhum personagem ainda.</p>}
        {characters.map((c) => {
          const donated = donatedNow(c, visit.visit)
          const short = DONATION - c.gold
          return (
            <div key={c.id} className="flex items-center gap-3 py-2">
              <Candle state={donated ? 'strong' : 'inert'} size="connection" className="shrink-0" />
              <p className="min-w-0 flex-1">
                <span className="block font-display text-name font-bold break-words">{c.name}</span>
                <span className="block text-support text-ink-soft">{donated ? 'Já doou nesta visita' : short > 0 ? `${c.gold} de ouro: ${short === 1 ? 'falta' : 'faltam'} ${short}` : `${c.gold} de ouro`}</span>
              </p>
              {!following && !donated && (
                <Button tone="ink" className="shrink-0" disabled={short > 0} aria-label={`Doar ${DONATION} de ouro: ${c.name}`} onClick={() => void donate(c.id)}>
                  Doar {DONATION}
                </Button>
              )}
              {!following && canTakeBack(c, visit.visit) && (
                <Button variant="text" className="shrink-0" aria-label={`Desfazer a doação: ${c.name}`} onClick={() => void undoDonation(c.id)}>
                  Desfazer
                </Button>
              )}
            </div>
          )
        })}
      </Panel>

      {blessed.length > 0 && (
        <section className="flex flex-col gap-1.5 rounded-base bg-ink p-4 text-on-accent">
          <h2 className="text-strong font-bold">Na mesa, no próximo cenário</h2>
          {blessed.map((c) => (
            <p key={c.id} className="text-body">
              {blessingLine(c.name, c.blessings ?? DONATION_BLESSINGS)}
            </p>
          ))}
        </section>
      )}

      <Panel className="flex flex-col gap-2">
        <h2 className="font-display text-name font-bold">Doações do grupo</h2>
        <p className="text-body">{campaign.donations} de ouro até agora.</p>
        <p className={campaign.donations >= DONATIONS_GOAL ? 'text-body font-bold' : 'text-support text-ink-soft'}>
          {campaign.donations >= DONATIONS_GOAL ? `O total chegou a ${DONATIONS_GOAL}. Vejam em “Caixas e envelopes”, na campanha.` : 'O que o total libera só aparece quando acontecer.'}
        </p>
        {!following &&
          (fixing ? (
            <Stepper
              label={`Doações de ${DONATION}`}
              value={Math.floor(campaign.donations / DONATION)}
              min={0}
              max={999}
              onChange={(n) => void updateCampaign(campaignId, () => ({ donations: n * DONATION }))}
              note="Conte também as feitas antes de usar o app. Mudar aqui não tira ouro de ninguém."
            />
          ) : (
            <Button variant="text" className="self-start" onClick={() => setFixing(true)}>
              Acertar o total
            </Button>
          ))}
      </Panel>
    </Screen>
  )
}
