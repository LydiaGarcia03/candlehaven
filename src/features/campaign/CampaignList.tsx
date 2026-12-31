import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link } from 'react-router'
import { Button } from '../../ui/Button.tsx'
import { buttonClasses } from '../../ui/buttonClasses.ts'
import { HeroPanel } from '../../ui/Panel.tsx'
import { RoundLink, Screen } from '../../ui/Screen.tsx'
import { PasteInvite } from '../share/PasteInvite.tsx'
import { SettingsIcon } from './icons.tsx'
import { campaignSummaries } from './summaries.ts'

/** Every campaign on this device; the most recent one in the highlight. */
export function CampaignList() {
  const campaigns = useLiveQuery(campaignSummaries)
  const [joining, setJoining] = useState(false)

  const settings = (
    <RoundLink to="/configuracoes" label="Configurações">
      <SettingsIcon />
    </RoundLink>
  )

  if (!campaigns) return <Screen title="Campanhas" actions={settings}>{null}</Screen>

  const [latest, ...others] = campaigns
  return (
    <Screen title="Campanhas" actions={settings}>
      {latest ? (
        <>
          <HeroPanel className="flex flex-col gap-2">
            <p className="text-support font-bold">Mais recente</p>
            <h2 className="font-display text-hero-name font-bold break-words">{latest.name}</h2>
            <p className="text-support">{latest.line}</p>
            <Link to={`/campanha/${latest.id}`} className={`${buttonClasses({ tone: 'ground' })} mt-2`}>
              Abrir
            </Link>
          </HeroPanel>
          {others.map((c) => (
            <Link key={c.id} to={`/campanha/${c.id}`} className="flex min-h-touch items-center gap-3 rounded-base bg-surface px-4 py-3 text-ink">
              <span className="min-w-0 flex-1">
                <span className="block font-display text-name font-bold break-words">{c.name}</span>
                <span className="block text-support text-ink-soft">{c.line}</span>
              </span>
              <ChevronIcon />
            </Link>
          ))}
          <Link to="/campanha/nova" className={buttonClasses({ variant: 'secondary' })}>
            Nova campanha
          </Link>
        </>
      ) : (
        <>
          <p className="text-body">Nenhuma campanha ainda. Cadastre o grupo e crie a primeira.</p>
          <Link to="/campanha/nova" className={buttonClasses({ main: true })}>
            Nova campanha
          </Link>
        </>
      )}
      <Button variant="secondary" onClick={() => setJoining(true)}>
        Entrar com convite
      </Button>
      <p className="text-support text-ink-soft">Para jogar um cenário fora da campanha, use a aba Combate.</p>
      {joining && <PasteInvite onClose={() => setJoining(false)} />}
    </Screen>
  )
}

function ChevronIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M9 6l6 6-6 6" />
    </svg>
  )
}
