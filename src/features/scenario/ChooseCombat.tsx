import { useLiveQuery } from 'dexie-react-hooks'
import { useContext, type ReactNode } from 'react'
import { Link } from 'react-router'
import { buttonClasses } from '../../ui/buttonClasses.ts'
import { ForwardIcon } from '../../ui/icons.tsx'
import { HeroPanel, Panel } from '../../ui/Panel.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { campaignSummaries } from '../campaign/summaries.ts'
import { ConnectionCandle } from '../share/ConnectionCandle.tsx'
import { FollowingContext } from '../share/following.ts'
import { COUNTS_FOR_CAMPAIGN, COUNTS_FOR_ONE_OFF } from './place.ts'

/** The combat tab with no fight under way: in which campaign, or a one-off fight. */
export function ChooseCombat() {
  const campaigns = useLiveQuery(campaignSummaries)
  const followed = useContext(FollowingContext)
  if (!campaigns) return <Screen title="Combate">{null}</Screen>

  const [latest, ...others] = campaigns
  const following = latest !== undefined && followed.has(latest.id)
  const oneOff: ReactNode = (
    <>
      <h2 className={latest ? 'font-display text-name font-bold' : 'font-display text-hero-name font-bold'}>Combate avulso</h2>
      <p className="text-support">É o modo casual do manual: um cenário fora da campanha, mesmo um já vencido, com heróis novos ou já criados. {COUNTS_FOR_ONE_OFF}</p>
      <Link to="/combate/avulso" className={`${buttonClasses(latest ? { variant: 'secondary' } : { tone: 'ground' })} mt-2`}>
        Montar combate avulso
      </Link>
    </>
  )

  return (
    <Screen title="Combate" subtitle="Onde vai ser?" {...(following ? { actions: <ConnectionCandle /> } : {})}>
      {latest && (
        <HeroPanel className="flex flex-col gap-2">
          <p className="text-support font-bold">{following ? 'Você está acompanhando' : 'Campanha mais recente'}</p>
          <h2 className="font-display text-hero-name font-bold break-words">{latest.name}</h2>
          {following ? (
            <p className="text-support">A mesa não está em combate agora. Quando começar um cenário, ele aparece aqui.</p>
          ) : (
            <>
              <p className="text-support">{latest.line}</p>
              <p className="text-support">{COUNTS_FOR_CAMPAIGN}</p>
              <Link to={`/combate/campanha/${latest.id}`} className={`${buttonClasses({ tone: 'ground' })} mt-2`}>
                Iniciar combate
              </Link>
            </>
          )}
        </HeroPanel>
      )}
      {others.map((c) => {
        const text = (
          <span className="min-w-0 flex-1">
            <span className="block font-display text-name font-bold break-words">{c.name}</span>
            <span className="block text-support text-ink-soft">{followed.has(c.id) ? 'Você está acompanhando: quem começa é a mesa' : c.line}</span>
          </span>
        )
        const look = 'flex min-h-touch items-center gap-3 rounded-base bg-surface px-4 py-3 text-ink'
        return followed.has(c.id) ? (
          <div key={c.id} className={look}>
            {text}
          </div>
        ) : (
          <Link key={c.id} to={`/combate/campanha/${c.id}`} className={look}>
            {text}
            <ForwardIcon />
          </Link>
        )
      })}
      {latest ? <Panel className="flex flex-col gap-2">{oneOff}</Panel> : <HeroPanel className="flex flex-col gap-2">{oneOff}</HeroPanel>}
      {!latest && (
        <>
          <p className="text-body">Nenhuma campanha ainda. Com uma, o app guarda personagens, cenários e descobertas entre as partidas.</p>
          <Link to="/campanha" className={buttonClasses({ variant: 'secondary' })}>
            Ir para Campanhas
          </Link>
        </>
      )}
    </Screen>
  )
}
