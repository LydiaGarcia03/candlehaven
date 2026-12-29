import type { CharacterRow } from '../../db/database.ts'
import { buyItem, sellItem, undoBuy, undoSell } from '../../db/shop.ts'
import type { ItemView } from '../../reveal/index.ts'
import { buyPrice, reputationPriceChange, sellPrice } from '../../rules/campaign.ts'
import { buyRefusal } from '../../rules/items.ts'
import { Button } from '../../ui/Button.tsx'
import { CoinIcon } from '../../ui/icons.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { supplyItem, type Shop } from '../campaign/shop.ts'
import { useFollowing } from '../share/following.ts'
import { itemText, minusOneText, slotLabel, usageText } from './items.ts'

export interface ShopNotice {
  text: string
  undo?: () => Promise<boolean>
}

const signed = (n: number) => (n > 0 ? `+${n}` : `−${Math.abs(n)}`)

/** One item card: its effect and either buying it or, when the character has it, selling it. */
export function ItemSheet({
  item,
  character: c,
  shop,
  onClose,
  onDone,
}: {
  item: ItemView
  character: CharacterRow
  shop: Shop
  onClose: () => void
  onDone: (notice: ShopNotice) => void
}) {
  const supply = supplyItem(item)
  const following = useFollowing(c.campaignId)
  const { reputation } = shop.campaign
  const copies = shop.copies(item)
  const owned = c.items.includes(supply.id)
  const refusal = buyRefusal(supply, c, reputation, copies)
  const price = buyPrice(item.cost, reputation)
  const change = reputationPriceChange(reputation)
  const sale = sellPrice(item.cost)
  const minusOne = minusOneText(item.minusOne ?? 0)

  const buy = async () => {
    const result = await buyItem(c.id, supply)
    onClose()
    if ('price' in result) onDone({ text: `${item.label}: comprado por ${result.price} de ouro.`, undo: () => undoBuy(c.id, supply.id, result.price) })
  }
  const sell = async () => {
    const got = await sellItem(c.id, supply)
    onClose()
    if (got !== undefined) onDone({ text: `${item.label}: vendido por ${got} de ouro.`, undo: () => undoSell(c.id, supply, got) })
  }

  const rows: [string, string | number][] = owned && !following
    ? [
        ['Preço da carta', item.cost],
        ['Venda, metade do preço', sale],
        [`${c.name} fica com`, `${c.gold + sale} de ouro`],
      ]
    : [
        ['Preço da carta', item.cost],
        ...(change === 0 ? [] : [[`Reputação ${signed(reputation)}`, signed(change)] as [string, string]]),
        ['Cópias na loja', copies],
        ...(following ? [] : [(refusal === 'gold' ? ['Faltam', `${price - c.gold} de ouro`] : [`${c.name} fica com`, `${c.gold - price} de ouro`]) as [string, string]]),
      ]

  return (
    <Sheet
      title={item.label}
      onClose={onClose}
      footer={
        following ? undefined : owned ? (
          <Button variant="secondary" main onClick={() => void sell()}>
            Vender por
            <span className="inline-flex items-center gap-1.5">
              <CoinIcon />
              {sale}
            </span>
          </Button>
        ) : (
          <Button main disabled={refusal !== undefined} onClick={() => void buy()}>
            {refusal === 'soldOut' ? (
              'Nenhuma cópia na loja'
            ) : (
              <>
                Comprar por
                <span className="inline-flex items-center gap-1.5">
                  <CoinIcon />
                  {price}
                </span>
              </>
            )}
          </Button>
        )
      }
    >
      <p className="text-body">{itemText(item)}</p>
      <p className="text-support text-ink-soft">
        Item {item.id}. {slotLabel(item)}. {usageText(item)} {minusOne}
      </p>
      <dl className="flex flex-col gap-1.5">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-3 text-body">
            <dt className="text-ink-soft">{label}</dt>
            <dd className="text-right font-bold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
    </Sheet>
  )
}
