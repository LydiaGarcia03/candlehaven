import { Link, Navigate, useParams } from 'react-router'
import { canLevelUp, prosperityLevel } from '../../rules/campaign.ts'
import { DONATION } from '../../rules/city.ts'
import type { Back } from '../../ui/back.ts'
import { buttonClasses } from '../../ui/buttonClasses.ts'
import { Panel } from '../../ui/Panel.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { useFollowing } from '../share/following.ts'
import { useCampaignGate } from './content.ts'
import { EventCall } from './EventCall.tsx'
import { LinkBlock } from './LinkBlock.tsx'
import { donorsLine, usePendingRun, useVisit } from './useVisit.ts'

/** "Na cidade": what can be done between two scenarios, in any order. */
export function CityScreen() {
  const { campaignId = '' } = useParams()
  const gate = useCampaignGate(campaignId)
  const visit = useVisit(campaignId)
  const run = usePendingRun(campaignId)
  const following = useFollowing(campaignId)
  const home = `/campanha/${campaignId}`
  if (visit === null) return <Navigate to={home} replace />
  if (!gate || !visit || run === undefined) return null
  // In a scenario, or before the first one: there is no visit.
  if (run || !visit.played) return <Navigate to={home} replace />

  const { campaign, characters } = visit
  const prosperity = prosperityLevel(campaign.prosperityMarks)
  const here: Back = { to: `${home}/cidade`, label: 'Voltar à cidade' }
  const growing = characters.flatMap((c) => {
    const level = canLevelUp(c.level, c.xp) ? c.level + 1 : c.level < prosperity ? prosperity : undefined
    return level === undefined ? [] : [{ id: c.id, name: c.name, note: `Pode ir ao nível ${level}` }]
  })
  const done = visit.city?.applied !== undefined

  return (
    <Screen title="Na cidade" subtitle="Façam em qualquer ordem" back={{ to: home, label: 'Voltar à campanha' }}>
      <EventCall campaignId={campaignId} type="city" play={visit.city} gate={gate} back={here} following={following} />
      <LinkBlock to={`${home}/santuario`} title="Doar ao santuário" line={donorsLine(visit.donors) ?? `${DONATION} de ouro por pessoa`} candle={visit.donors.length > 0 ? 'strong' : 'inert'} />
      <People title="Loja" people={characters.map((c) => ({ id: c.id, name: c.name, note: `${c.gold} de ouro` }))} to={(id) => `/personagens/${id}/loja`} back={here} empty="Nenhum personagem ainda." />
      <People title="Subir de nível" people={growing} to={(id) => `/personagens/${id}`} back={here} empty="Ninguém pode subir agora." />
      {!following && (
        <People
          title="Aposentadoria"
          people={characters.flatMap((c) => (c.personalQuest === undefined ? [] : [{ id: c.id, name: c.name, note: 'Cumpriu a missão?' }]))}
          to={(id) => `/personagens/${id}/aposentadoria`}
          back={here}
          empty="Ninguém neste aparelho tem missão pessoal."
        />
      )}
      {!following && (
        <div className="mt-auto flex flex-col pt-2">
          <Link to={`${home}/combate`} className={buttonClasses(done ? { main: true } : { variant: 'secondary' })}>
            Seguir para o próximo cenário
          </Link>
        </div>
      )}
    </Screen>
  )
}

function People({ title, people, to, back, empty }: { title: string; people: { id: string; name: string; note: string }[]; to: (id: string) => string; back: Back; empty: string }) {
  return (
    <Panel className="flex flex-col">
      <h2 className="font-display text-name font-bold">{title}</h2>
      {people.length === 0 && <p className="text-support text-ink-soft">{empty}</p>}
      {people.length > 0 && (
        <ul className="divide-y divide-line">
          {people.map((p) => (
            <li key={p.id}>
              <Link to={to(p.id)} state={{ back }} className="flex min-h-touch items-center justify-between gap-3 py-2 text-ink">
                <span className="min-w-0 text-body font-bold break-words">{p.name}</span>
                <span className="shrink-0 text-support text-ink-soft">{p.note}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}
