import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import { addCampaignReveal, campaignCharacters, campaignReveals, removeCampaignReveal } from '../../db/campaigns.ts'
import type { CharacterRow, ChestApplied } from '../../db/database.ts'
import { applyCampaignChest, undoCampaignChest } from '../../db/shop.ts'
import type { ChestView } from '../../reveal/index.ts'
import { sellPrice } from '../../rules/campaign.ts'
import { entityId } from '../../sync/wire.ts'
import { chestGains } from '../../rules/chest-rewards.ts'
import { lootOutcome } from '../../rules/items.ts'
import { BackLink } from '../../ui/BackLink.tsx'
import { Button } from '../../ui/Button.tsx'
import { buttonClasses } from '../../ui/buttonClasses.ts'
import { ChestArt, ClosedChest } from '../../ui/ChestArt.tsx'
import { HeroPanel, Panel } from '../../ui/Panel.tsx'
import { Segmented } from '../../ui/Segmented.tsx'
import { chestLines } from '../scenario/chest-text.ts'
import { useFollowing } from '../share/following.ts'
import { useOnce } from '../share/useOnce.ts'
import { supplyItem, useShop, type Shop } from './shop.ts'
import { useCampaignChests } from './useCampaignChests.ts'

/** Segmented value for someone who is not on the list anymore. */
const NOBODY = 'nobody'

/** A chest of the campaign, opened outside the app's fight: hold to open, then who opened it and "Aplicar à campanha". */
export function CampaignChest() {
  const { campaignId = '', chestId = '' } = useParams()
  const chests = useCampaignChests(campaignId)
  const shop = useShop(campaignId)
  const following = useFollowing(campaignId)
  const party = useLiveQuery(() => campaignCharacters(campaignId), [campaignId])
  const record = useLiveQuery(async () => (await campaignReveals(campaignId, 'chest')).find((r) => r.contentId === chestId) ?? null, [campaignId, chestId])
  if (!chests || !shop || !party || record === undefined) return null

  const list = `/campanha/${campaignId}/baus`
  const row = chests.rows.find((r) => r.id === chestId)
  // A number that is not in an unlocked scenario says nothing, not even that it exists.
  if (!row) return <Navigate to={list} replace />
  if (row.situation === 'fight') return <Navigate to={`/combate/bau/${chestId}`} replace />
  const chest = chests.gate.chest(chestId)
  if (following && chest.locked) return <Navigate to={list} replace />

  return (
    <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-4 px-screen pt-4 pb-4">
      <BackLink to={list} label="Voltar aos baús" />
      {chest.locked ? (
        <ClosedChest id={chestId} onOpen={() => void addCampaignReveal(campaignId, { kind: 'chest', id: chestId }, `scenario:${row.scenarioId}`)} />
      ) : (
        <>
          <ChestArt state="open" className="max-w-[150px]" />
          <h1 className="text-center font-display text-reveal font-medium">Baú {chestId}</h1>
          <HeroPanel className="flex flex-col gap-2">
            <h2 className="text-strong font-bold">Conteúdo</h2>
            <ul className="flex flex-col gap-1 text-body font-bold">
              {chestLines(chest.content).map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </HeroPanel>
          {record?.applied ? (
            <Applied applied={record.applied} chest={chest.content} party={party} campaignId={campaignId} chestId={chestId} entity={entityId.reveal(record.syncId)} />
          ) : following ? (
            <p className="text-body">A mesa ainda vai aplicar este baú à campanha.</p>
          ) : (
            <Apply chest={chest.content} party={party} shop={shop} campaignId={campaignId} chestId={chestId} entity={entityId.reveal(record?.syncId ?? '')} />
          )}
        </>
      )}
    </div>
  )
}

interface OpenChestProps {
  chest: ChestView
  party: CharacterRow[]
  campaignId: string
  chestId: string
  /** The chest's record in a shared campaign. */
  entity: string
}

function Apply({ chest, party, shop, campaignId, chestId, entity }: OpenChestProps & { shop: Shop }) {
  const once = useOnce(campaignId)
  const [picked, setPicked] = useState<string>()
  const who = picked ?? party[0]?.id ?? NOBODY
  const character = party.find((c) => c.id === who)
  const gains = chestGains(chest.rewards)
  const cards = chest.items.map(supplyItem)
  const drawDesign = chest.rewards.some((r) => r.type === 'randomItemDesign')
  const drawScenario = chest.rewards.some((r) => r.type === 'randomScenario')

  const changes: string[] = []
  if (character) {
    const received = [gains.gold > 0 && `${gains.gold} de ouro`, gains.xp > 0 && `${gains.xp} de XP`, gains.checkmarks > 0 && `${gains.checkmarks} ${gains.checkmarks === 1 ? 'marca' : 'marcas'} de objetivo`].filter(Boolean)
    if (received.length > 0) changes.push(`${character.name} recebe ${received.join(' e ')}.`)
  }
  for (const id of gains.items) {
    const item = chest.items.find((i) => String(i.id) === id)
    if (!item) continue
    if (!character) {
      changes.push(`${item.label} vai para a loja.`)
      continue
    }
    // Looted before anyone had it, the card itself is the copy; otherwise it depends on what the shop still has.
    const known = !shop.gate.item(id).locked
    const outcome = lootOutcome(supplyItem(item), character.items, known && shop.copies(item) < 1)
    if (outcome.kept) changes.push(`${character.name} fica com ${item.label}. Dá para equipar a partir do próximo cenário.`)
    else if (character.items.includes(id)) changes.push(`${character.name} já tem ${item.label}: vende na hora por ${sellPrice(item.cost)} de ouro.`)
    else changes.push(`Não sobrou cópia de ${item.label}: ${character.name} recebe ${sellPrice(item.cost)} de ouro.`)
  }
  if (gains.designs.length > 0) changes.push('Todas as cópias do projeto entram na loja.')
  if (gains.scenarios.length > 0) changes.push(`O cenário ${gains.scenarios.join(' e ')} entra na lista.`)

  return (
    <div className="mt-auto flex flex-col gap-3">
      <h2 className="text-strong font-bold">Quem abriu?</h2>
      <Segmented
        label="Quem abriu?"
        columns={2}
        options={[...party.map((c) => ({ value: c.id, label: c.name })), { value: NOBODY, label: 'Ninguém da lista' }]}
        value={who}
        onChange={setPicked}
        optionClassName="bg-surface text-ink"
      />
      {(changes.length > 0 || drawDesign || drawScenario) && (
        <Panel className="flex flex-col gap-2">
          <h2 className="text-strong font-bold">O que muda</h2>
          {changes.map((line) => (
            <p key={line} className="text-body">
              {line}
            </p>
          ))}
          {drawDesign && <p className="text-body">Comprem a carta de projeto e liberem pelo número, na loja de qualquer personagem.</p>}
          {drawScenario && (
            <Link to={`/campanha/${campaignId}/cenarios`} className={buttonClasses({ variant: 'secondary' })}>
              Liberar o cenário pelo número
            </Link>
          )}
        </Panel>
      )}
      {once.error && (
        <p role="alert" className="text-body font-bold">
          {once.error}
        </p>
      )}
      <Button main tone="ink" disabled={once.busy} onClick={() => void once.run(entity, 'apply', () => applyCampaignChest(campaignId, chestId, character?.id, gains, cards))}>
        Aplicar à campanha
      </Button>
      <Button variant="text" onClick={() => void removeCampaignReveal(campaignId, { kind: 'chest', id: chestId })}>
        Desfazer: não abrimos este baú
      </Button>
    </div>
  )
}

function Applied({ applied, chest, party, campaignId, chestId, entity }: OpenChestProps & { applied: ChestApplied }) {
  const following = useFollowing(campaignId)
  const once = useOnce(campaignId)
  const [refused, setRefused] = useState(false)
  const name = party.find((c) => c.id === applied.characterId)?.name
  const sold = chest.items.filter((i) => applied.sold.includes(String(i.id))).map((i) => i.label)
  return (
    <Panel className="flex flex-col gap-2">
      <p className="text-body font-bold">{name ? `Aplicado a ${name}.` : 'Aplicado à campanha.'}</p>
      {sold.length > 0 && <p className="text-body">Vendido na hora: {sold.join(' e ')}.</p>}
      {once.error && (
        <p role="alert" className="text-body font-bold">
          {once.error}
        </p>
      )}
      {refused && (
        <p className="text-support" role="status">
          Não dá mais para desfazer: o ouro foi gasto ou o item já mudou de lugar.
        </p>
      )}
      {!following && (
        <Button variant="text" className="self-start" disabled={once.busy} onClick={() => void once.run(entity, 'undo', () => undoCampaignChest(campaignId, chestId)).then((done) => setRefused(done === false))}>
          Desfazer
        </Button>
      )}
    </Panel>
  )
}
