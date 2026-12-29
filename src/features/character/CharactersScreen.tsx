import { Panel } from '../../ui/Panel.tsx'
import { Screen } from '../../ui/Screen.tsx'

export function CharactersScreen() {
  return (
    <Screen title="Personagens">
      <Panel>
        <p className="text-body">Nenhum personagem ainda. As fichas chegam junto com as campanhas.</p>
      </Panel>
    </Screen>
  )
}
