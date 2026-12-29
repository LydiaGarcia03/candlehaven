import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { campaignCounts, createCampaign, listCampaigns } from '../../db/campaigns.ts'
import { prosperityLevel } from '../../rules/campaign.ts'
import { Button } from '../../ui/Button.tsx'
import { buttonClasses } from '../../ui/buttonClasses.ts'
import { HeroPanel } from '../../ui/Panel.tsx'
import { RoundLink, Screen } from '../../ui/Screen.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { PasteInvite } from '../share/PasteInvite.tsx'
import { SettingsIcon } from './icons.tsx'
import { countLabel } from './text.ts'

interface CampaignSummary {
  id: string
  name: string
  line: string
}

async function summaries(): Promise<CampaignSummary[]> {
  const campaigns = await listCampaigns()
  return Promise.all(
    campaigns.map(async (c) => {
      const { characters, won } = await campaignCounts(c.id)
      const line = [
        countLabel(characters, 'personagem', 'personagens'),
        `prosperidade ${prosperityLevel(c.prosperityMarks)}`,
        countLabel(won, 'cenário vencido', 'cenários vencidos'),
      ].join(' · ')
      return { id: c.id, name: c.name, line }
    }),
  )
}

/** Every campaign on this device; the most recent one in the highlight. */
export function CampaignList() {
  const campaigns = useLiveQuery(summaries)
  const [creating, setCreating] = useState(false)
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
          <Button variant="secondary" onClick={() => setCreating(true)}>
            Nova campanha
          </Button>
        </>
      ) : (
        <>
          <p className="text-body">Nenhuma campanha ainda. Dê um nome e crie a primeira.</p>
          <NewCampaignForm />
        </>
      )}
      <Button variant="secondary" onClick={() => setJoining(true)}>
        Entrar com convite
      </Button>
      <p className="text-support text-ink-soft">Para jogar um cenário fora da campanha, use a aba Combate.</p>
      {joining && <PasteInvite onClose={() => setJoining(false)} />}
      {creating && (
        <Sheet title="Nova campanha" onClose={() => setCreating(false)}>
          <NewCampaignForm />
        </Sheet>
      )}
    </Screen>
  )
}

/** Name and create. Empty name becomes "Nossa campanha". */
function NewCampaignForm() {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const create = async () => {
    setBusy(true)
    const id = await createCampaign(name)
    void navigate(`/campanha/${id}`)
  }
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault()
        void create()
      }}
    >
      <label className="flex flex-col gap-1">
        <span className="text-body">Nome da campanha</span>
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Nossa campanha"
          className="min-h-touch w-full rounded-base border-2 border-outline bg-sunken px-3 text-body text-ink placeholder:text-ink-soft"
        />
      </label>
      <Button type="submit" main disabled={busy}>
        Criar campanha
      </Button>
    </form>
  )
}

function ChevronIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M9 6l6 6-6 6" />
    </svg>
  )
}
