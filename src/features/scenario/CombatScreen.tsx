import { Panel } from '../../ui/Panel.tsx'
import { Screen } from '../../ui/Screen.tsx'

export function CombatScreen() {
  return (
    <Screen title="Combate">
      <Panel>
        <p className="text-body">Nenhum combate em andamento. Começar um cenário chega na próxima versão do app.</p>
      </Panel>
    </Screen>
  )
}
