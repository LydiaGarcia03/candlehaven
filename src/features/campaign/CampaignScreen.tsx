import { Panel } from '../../ui/Panel.tsx'
import { RoundLink, Screen } from '../../ui/Screen.tsx'

export function CampaignScreen() {
  return (
    <Screen
      title="Campanha"
      actions={
        <RoundLink to="/configuracoes" label="Configurações">
          <SettingsIcon />
        </RoundLink>
      }
    >
      <Panel>
        <p className="text-body">Nenhuma campanha ainda. Criar campanhas chega na próxima versão do app.</p>
      </Panel>
    </Screen>
  )
}

function SettingsIcon() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <path d="M4 7h9M17 7h3M4 17h3M11 17h9" />
      <circle cx="15" cy="7" r="2" />
      <circle cx="9" cy="17" r="2" />
    </svg>
  )
}
