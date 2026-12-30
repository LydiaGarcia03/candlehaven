import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import { campaignDiscoveries, getCampaign, getCharacter } from '../../db/campaigns.ts'
import type { CampaignRow, CharacterRow, Retirement } from '../../db/database.ts'
import { retire, undoRetirement, type UndoRefusal } from '../../db/retirement.ts'
import { openGate, type Gate } from '../../reveal/index.ts'
import { retirementOpeningId, type OpeningTarget } from '../../rules/openings.ts'
import { useBack, type Back } from '../../ui/back.ts'
import { Button } from '../../ui/Button.tsx'
import { buttonClasses } from '../../ui/buttonClasses.ts'
import { HoldToReveal } from '../../ui/HoldToReveal.tsx'
import { HeroPanel, Panel } from '../../ui/Panel.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { useCampaignGate } from '../campaign/content.ts'
import { classEvents, eventsLine, targetTitle } from '../campaign/openings-text.ts'
import { supplyItem } from '../campaign/shop.ts'
import { usePendingRun } from '../campaign/useVisit.ts'
import { useFollowing } from '../share/following.ts'
import { classView } from './content.ts'
import { itemViews } from './items.ts'

const REFUSED: Record<UndoRefusal, string> = {
  class: 'já há personagem da classe que a caixa abriu',
  next: 'o próximo personagem já recebeu a vantagem extra',
  item: 'alguém já comprou um dos itens devolvidos',
}

/** "Aposentadoria": before, what changes and the hold to confirm; after, what to open and what to do at the table. */
export function RetirementScreen() {
  const { characterId = '' } = useParams()
  const character = useLiveQuery(async () => (await getCharacter(characterId)) ?? null, [characterId])
  const campaignId = character?.campaignId ?? ''
  const campaign = useLiveQuery(() => getCampaign(campaignId), [campaignId])
  const gate = useCampaignGate(character?.campaignId)
  const following = useFollowing(character?.campaignId)
  if (character === null) return <Navigate to="/personagens" replace />
  if (!character || !campaign || !gate) return null
  if (character.status === 'retired') return <Retired character={character} campaign={campaign} gate={gate} following={following} />
  // The quest stays on its owner's device: only there it can be fulfilled.
  if (following || character.personalQuest === undefined) return <Navigate to={`/personagens/${characterId}`} replace />
  return <Retiring character={character} questId={character.personalQuest} gate={gate} />
}

/** The hold says the quest was fulfilled: only then what it unlocks comes out of the gate. */
async function questTarget(campaignId: string, questId: string): Promise<OpeningTarget | undefined> {
  const known = await campaignDiscoveries(campaignId)
  const quest = (await openGate({ ...known, reveals: [...known.reveals, { kind: 'personalQuest', id: questId }] })).personalQuest(questId)
  if (quest.locked || quest.content.unlocks.locked) return undefined
  const { classId, envelope } = quest.content.unlocks.content
  return classId ? { kind: 'class', id: classId } : envelope ? { kind: 'envelope', id: envelope } : undefined
}

function Changes({ gold, items }: Pick<Retirement, 'gold' | 'items'>) {
  const rows = [
    ['Itens de volta à loja', String(items.length)],
    ['Ouro perdido', String(gold)],
    ['Prosperidade', '+1'],
    ['Próximo personagem do jogador', '+1 vantagem'],
  ]
  return (
    <Panel>
      <dl className="divide-y divide-line">
        {rows.map(([label, value]) => (
          <div key={label} className="flex items-baseline justify-between gap-3 py-2">
            <dt className="min-w-0 text-body">{label}</dt>
            <dd className="shrink-0 text-body font-bold">{value}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  )
}

function Retiring({ character: c, questId, gate }: { character: CharacterRow; questId: string; gate: Gate }) {
  const back = useBack({ to: `/personagens/${c.id}`, label: 'Voltar à ficha' })
  const run = usePendingRun(c.campaignId)
  const [failed, setFailed] = useState(false)
  if (run === undefined) return null
  const confirm = async () => {
    const target = await questTarget(c.campaignId, questId)
    setFailed(!(await retire(c.id, { target, events: classEvents(classView(gate, c.classId)?.retireEvent) })))
  }
  return (
    <Screen title="Aposentadoria" back={{ to: back.to, label: back.label }}>
      <div className="flex flex-col gap-1 rounded-base bg-ink px-4 py-3 text-on-accent">
        <h2 className="font-display text-name font-bold">Missão cumprida?</h2>
        <p className="text-body">{c.name} encontrou o que procurava e não volta à estrada.</p>
      </div>
      <Changes gold={c.gold} items={c.items} />
      {run ? (
        <p className="text-body font-bold">Só na cidade: terminem o combate e apliquem o resultado antes.</p>
      ) : (
        <>
          <p className="text-support text-ink-soft">Loja, doação e nível ainda podem ser feitos antes. Depois da missão cumprida, {c.name} não joga outro cenário.</p>
          {failed && (
            <p role="alert" className="text-body font-bold">
              Não deu para aposentar agora. Vejam se há um combate aberto nesta campanha.
            </p>
          )}
          <div className="mt-auto pt-2">
            <HoldToReveal label={`Segure para aposentar ${c.name}`} question={`Aposentar ${c.name}?`} onReveal={() => void confirm()} />
          </div>
        </>
      )}
    </Screen>
  )
}

function Retired({ character: c, campaign, gate, following }: { character: CharacterRow; campaign: CampaignRow; gate: Gate; following: boolean }) {
  const back = useBack({ to: '/personagens', label: 'Personagens' })
  const [refused, setRefused] = useState<UndoRefusal>()
  const { retirement } = c
  const here: Back = { to: `/personagens/${c.id}/aposentadoria`, label: 'Voltar à aposentadoria' }
  const target = retirement?.target
  const opening = retirementOpeningId(c.id)
  const opened = campaign.opened?.[opening] !== undefined
  const table = [eventsLine(retirement?.events ?? []), 'Abram o Livro de Registros da Cidade, se ainda não abriram.'].filter((l) => l !== undefined)

  return (
    <Screen title={`${c.name} se aposentou`} subtitle={[c.player, `nível ${c.level}`].filter(Boolean).join(' · ')} back={{ to: back.to, label: back.label }}>
      {target && (
        <HeroPanel className="flex flex-col gap-2">
          <h2 className="font-display text-hero-name font-bold">{targetTitle(target)}</h2>
          <p className="text-body">{opened ? 'Já abriram.' : 'A missão cumprida manda abrir.'}</p>
          <Link to={`/campanha/${campaign.id}/caixas/${opening}`} state={{ back: here }} className={buttonClasses({ tone: 'ink' })}>
            {opened ? 'Ver' : target.kind === 'class' ? 'Ir para a caixa' : 'Ir para o envelope'}
          </Link>
        </HeroPanel>
      )}
      {retirement && <Changes gold={retirement.gold} items={retirement.items} />}
      <Panel className="flex flex-col gap-1.5">
        <h2 className="text-strong font-bold">Na mesa</h2>
        {table.map((line) => (
          <p key={line} className="text-body">
            {line}
          </p>
        ))}
      </Panel>
      {!following && (
        <Link to="/personagens/novo" className={buttonClasses({ variant: 'secondary' })}>
          Criar o próximo personagem
        </Link>
      )}
      {refused && (
        <p role="status" className="text-support">
          Não dá para desfazer: {REFUSED[refused]}.
        </p>
      )}
      {!following && retirement && c.personalQuest !== undefined && (
        <Button variant="text" className="self-start" onClick={() => void undoRetirement(c.id, itemViews(gate, retirement.items).map(supplyItem)).then(setRefused)}>
          Desfazer a aposentadoria
        </Button>
      )}
    </Screen>
  )
}
