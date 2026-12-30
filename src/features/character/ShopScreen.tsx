import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { useParams } from 'react-router'
import { addCampaignReveal, getCharacter, removeCampaignReveal } from '../../db/campaigns.ts'
import type { CharacterRow } from '../../db/database.ts'
import { activeRun } from '../../db/runs.ts'
import type { ItemView } from '../../reveal/index.ts'
import { buyPrice } from '../../rules/campaign.ts'
import { buyRefusal } from '../../rules/items.ts'
import { useBack } from '../../ui/back.ts'
import { BackLink } from '../../ui/BackLink.tsx'
import { Button } from '../../ui/Button.tsx'
import { Chip } from '../../ui/Chip.tsx'
import { HoldToReveal } from '../../ui/HoldToReveal.tsx'
import { CoinIcon, DownIcon } from '../../ui/icons.tsx'
import { Notice } from '../../ui/Notice.tsx'
import { NumberPad } from '../../ui/NumberPad.tsx'
import { HeroPanel } from '../../ui/Panel.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { ORIGIN_BY_NUMBER } from '../campaign/scenarios.ts'
import { supplyItem, useShop, type Shop } from '../campaign/shop.ts'
import { useFollowing } from '../share/following.ts'
import { ItemSheet } from './ItemSheet.tsx'
import { itemText } from './items.ts'
import { useShopNotice } from './useShopNotice.ts'

const FILTERS = [
  { label: 'Todos', shown: 'todos os itens', slots: undefined },
  { label: 'Cabeça', shown: 'cabeça', slots: ['head'] },
  { label: 'Corpo', shown: 'corpo', slots: ['body'] },
  { label: 'Mãos', shown: 'mãos', slots: ['onehand', 'twohand'] },
  { label: 'Pernas', shown: 'pernas', slots: ['legs'] },
  { label: 'Pequenos', shown: 'itens pequenos', slots: ['small'] },
]

/** The shop for one character: every item the campaign has, with its price for the current reputation. */
export function ShopScreen() {
  const { characterId = '' } = useParams()
  const character = useLiveQuery(async () => (await getCharacter(characterId)) ?? null, [characterId])
  if (character === undefined) return null
  if (character === null) {
    return (
      <div className="mx-auto flex w-full max-w-[480px] flex-col gap-3 px-screen pt-4">
        <BackLink to="/personagens" label="Voltar aos personagens" />
        <p className="text-body">Personagem não encontrado. Ele pode ter sido apagado junto com a campanha.</p>
      </div>
    )
  }
  return <ShopFor character={character} />
}

type Asking = { step: 'number' } | { step: 'reveal'; id: string }

function ShopFor({ character: c }: { character: CharacterRow }) {
  const shop = useShop(c.campaignId)
  const fighting = useLiveQuery(async () => (await activeRun())?.campaignId === c.campaignId, [c.campaignId], false)
  const following = useFollowing(c.campaignId)
  const [filter, setFilter] = useState(FILTERS[0]!)
  const [filtering, setFiltering] = useState(false)
  const [open, setOpen] = useState<string>()
  const [asking, setAsking] = useState<Asking>()
  const { notice, setNotice } = useShopNotice()
  const back = useBack({ to: `/personagens/${c.id}`, label: `Ficha de ${c.name}` })
  if (!shop) return null
  const { gate } = shop

  const items = gate.listItems().map((i) => i.content).filter((i) => !filter.slots || filter.slots.includes(i.slot))
  const shown = open === undefined ? undefined : gate.item(open)

  const pick = (n: number) => {
    const id = String(n)
    if (gate.itemExists(id) && gate.item(id).locked) return setAsking({ step: 'reveal', id })
    setAsking(undefined)
    setNotice({ text: gate.itemExists(id) ? `O item ${id} já está na loja.` : `Não há item ${id} na caixa. Confira o número.` })
  }
  const reveal = async (id: string) => {
    setAsking(undefined)
    await addCampaignReveal(c.campaignId, { kind: 'item', id }, ORIGIN_BY_NUMBER)
    setNotice({
      text: `Item ${id} na loja.`,
      undo: async () => {
        await removeCampaignReveal(c.campaignId, { kind: 'item', id })
        return true
      },
    })
  }

  return (
    <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-3 px-screen pt-4 pb-4">
      <BackLink to={back.to} label={back.label} />
      <HeroPanel className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-hero-name font-bold">Loja</h1>
          <p className="text-support font-bold break-words">{following ? `Preços para ${c.name}` : `${c.name} está comprando`}</p>
        </div>
        <p className="shrink-0 text-right">
          <span className="block font-display text-hero-name font-bold tabular-nums">{c.gold}</span>
          <span className="block text-support font-bold">de ouro</span>
        </p>
      </HeroPanel>
      {fighting && !following && <p className="text-support text-ink-soft">Há um combate em andamento. A loja só abre na cidade, entre cenários.</p>}
      {notice && <Notice {...notice} />}

      <Button variant="secondary" className="justify-between!" aria-haspopup="dialog" onClick={() => setFiltering(true)}>
        <span>
          <span className="font-medium text-ink-soft">Mostrar:</span> {filter.shown}
        </span>
        <DownIcon />
      </Button>

      {items.length === 0 ? (
        <p className="text-body">Nenhum item deste tipo na loja ainda.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((item) => (
            <li key={item.id}>
              <ItemRow item={item} character={c} shop={shop} onOpen={() => setOpen(String(item.id))} />
            </li>
          ))}
        </ul>
      )}

      {!following && (
        <div className="sticky bottom-(--nav-height) z-10 mt-auto border-t border-line bg-ground pt-3">
          <Button variant="secondary" className="w-full" onClick={() => setAsking({ step: 'number' })}>
            Liberar item pelo número
          </Button>
        </div>
      )}

      {filtering && (
        <Sheet title="Mostrar" onClose={() => setFiltering(false)}>
          <div className="grid grid-cols-2 gap-2">
            {FILTERS.map((f) => (
              <Chip
                key={f.label}
                on={f === filter}
                aria-pressed={f === filter}
                className="justify-center"
                onClick={() => {
                  setFilter(f)
                  setFiltering(false)
                }}
              >
                {f.label}
              </Chip>
            ))}
          </div>
        </Sheet>
      )}

      {shown && !shown.locked && <ItemSheet item={shown.content} character={c} shop={shop} onClose={() => setOpen(undefined)} onDone={setNotice} />}
      {asking?.step === 'number' && (
        <NumberPad title="Liberar item" maxDigits={3} confirmLabel={(n) => `Item ${n}`} onClose={() => setAsking(undefined)} onConfirm={pick} />
      )}
      {asking?.step === 'reveal' && (
        <Sheet title={`Item ${asking.id}`} onClose={() => setAsking(undefined)}>
          <p className="text-body">
            Use quando comprarem uma carta do baralho de projetos, ou quando o jogo mandar. Todas as cópias dela entram na loja da campanha.
          </p>
          <HoldToReveal
            label={`Segure para liberar o ${asking.id}`}
            question={`Liberar o item ${asking.id}?`}
            onReveal={() => void reveal(asking.id)}
          />
          <p className="text-center text-support text-ink-soft">Dá para desfazer o registro depois.</p>
        </Sheet>
      )}
    </div>
  )
}

/** Name and effect on the left; the price with its coin on the right, filled only when it can be bought. */
function ItemRow({ item, character: c, shop, onOpen }: { item: ItemView; character: CharacterRow; shop: Shop; onOpen: () => void }) {
  const following = useFollowing(c.campaignId)
  const price = buyPrice(item.cost, shop.campaign.reputation)
  const refusal = buyRefusal(supplyItem(item), c, shop.campaign.reputation, shop.copies(item))
  const coin = (
    <span className="inline-flex items-center gap-1 text-main font-extrabold tabular-nums">
      <CoinIcon />
      {price}
    </span>
  )
  return (
    <button type="button" onClick={onOpen} className="flex min-h-18 w-full items-center gap-3 rounded-base bg-surface py-2 pr-2 pl-4 text-left text-ink">
      <span className="min-w-0 flex-1">
        <span className="block text-body font-bold break-words">{item.label}</span>
        <span className="line-clamp-2 text-support text-ink-soft">{itemText(item)}</span>
      </span>
      {refusal === undefined && !following ? (
        <span className="flex min-h-touch w-21 shrink-0 items-center justify-center rounded-base bg-ink text-on-accent">{coin}</span>
      ) : (
        <span className="flex w-21 shrink-0 flex-col items-center text-center text-support text-ink-soft">
          {refusal === 'owned' ? <b className="text-accent">Já tem</b> : coin}
          {refusal === 'gold' && !following && <span>faltam {price - c.gold}</span>}
          {refusal === 'soldOut' && <span>sem cópias</span>}
        </span>
      )}
    </button>
  )
}
