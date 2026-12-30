import type { ReactNode } from 'react'
import { APP_NAME, SOURCE_URL } from '../../config/app.ts'
import { Panel } from '../../ui/Panel.tsx'
import { Screen } from '../../ui/Screen.tsx'

const LINK = 'font-bold text-accent underline underline-offset-4'

export function AboutScreen() {
  return (
    <Screen title={`Sobre o ${APP_NAME}`} back={{ to: '/configuracoes', label: 'Voltar às configurações' }}>
      <Panel className="flex flex-col gap-3 text-body">
        <p>
          Projeto de fã, pessoal, não oficial e sem fins lucrativos, para acompanhar campanhas e combates de Gloomhaven
          durante a partida. É preciso ter o jogo para jogar.
        </p>
        <p>
          Gloomhaven e todas as propriedades, imagens e textos relacionados pertencem à{' '}
          <ExternalLink href="https://cephalofair.com">Cephalofair Games</ExternalLink>, com todos os direitos reservados.
          Este app não tem ligação com a Cephalofair Games nem o apoio dela.
        </p>
      </Panel>

      <Panel className="flex flex-col gap-3 text-body">
        <h2 className="font-display text-name font-medium">Código</h2>
        <p>
          O código é software livre, sob a licença GNU Affero General Public License, versão 3 (AGPL-3.0). A licença não
          cobre o conteúdo do Gloomhaven.
        </p>
        <p>
          <ExternalLink href={SOURCE_URL}>Código-fonte no GitHub</ExternalLink>
        </p>
      </Panel>

      <Panel className="flex flex-col gap-3 text-body">
        <h2 className="font-display text-name font-medium">Créditos</h2>
        <ul className="flex flex-col gap-3">
          <li>
            <ExternalLink href="https://github.com/Lurkars/gloomhavensecretariat">Gloomhaven Secretariat</ExternalLink>:
            dados do jogo e tradução, AGPL-3.0, e as fontes que ele credita no{' '}
            <ExternalLink href="https://github.com/Lurkars/gloomhavensecretariat#copyright--license">README dele</ExternalLink>.
          </li>
          <li>
            <ExternalLink href="https://boardgamegeek.com/thread/1733586/files-creation">
              Creator Pack de Isaac Childres
            </ExternalLink>
            : símbolos das condições, sem o losango em volta, das caixas de classe e dos atributos dos monstros, sem as cores, CC BY-NC-SA 4.0.
          </li>
          <li>
            Fontes Grenze Gotisch, Alegreya, Alegreya Sans e Atkinson Hyperlegible: SIL Open Font License 1.1.
          </li>
        </ul>
      </Panel>
    </Screen>
  )
}

function ExternalLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className={LINK}>
      {children}
    </a>
  )
}
