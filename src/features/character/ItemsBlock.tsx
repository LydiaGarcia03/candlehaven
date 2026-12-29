import { useState } from 'react'
import { Link } from 'react-router'
import type { CharacterRow } from '../../db/database.ts'
import { takenItems } from '../../rules/items.ts'
import { Button } from '../../ui/Button.tsx'
import { buttonClasses } from '../../ui/buttonClasses.ts'
import { Notice } from '../../ui/Notice.tsx'
import { Panel } from '../../ui/Panel.tsx'
import { useShop } from '../campaign/shop.ts'
import { useFollowing } from '../share/following.ts'
import { EquipSheet } from './EquipSheet.tsx'
import { itemText, itemViews, slotLookup } from './items.ts'
import { ItemSheet } from './ItemSheet.tsx'
import { useShopNotice } from './useShopNotice.ts'

/** The character's items: tap one to read or sell it; "Ir à loja" to buy; and what goes into the next scenario. */
export function ItemsBlock({ character: c }: { character: CharacterRow }) {
  const shop = useShop(c.campaignId)
  const following = useFollowing(c.campaignId)
  const [open, setOpen] = useState<string>()
  const [equipping, setEquipping] = useState(false)
  const { notice, setNotice } = useShopNotice()
  if (!shop) return null
  const items = itemViews(shop.gate, c.items)
  const shown = items.find((i) => String(i.id) === open)
  const taken = takenItems(c.equipped, c.items, slotLookup(shop.gate), c.level)

  return (
    <>
      <Panel className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-display text-name font-bold">Itens</h2>
          <Link to={`/personagens/${c.id}/loja`} className={buttonClasses({ variant: 'text' })}>
            {following ? 'Ver a loja' : 'Ir à loja'}
          </Link>
        </div>
        {items.length === 0 && <p className="text-support text-ink-soft">Nenhum item ainda.</p>}
        <div className="flex flex-col divide-y divide-line">
          {items.map((item) => (
            <button key={item.id} type="button" onClick={() => setOpen(String(item.id))} className="flex min-h-main flex-col justify-center py-2 text-left">
              <span className="text-body font-bold break-words">{item.label}</span>
              <span className="line-clamp-2 text-support text-ink-soft">{itemText(item)}</span>
            </button>
          ))}
        </div>
        {following && taken.length > 0 && (
          <p className="pt-1 text-support text-ink-soft">
            Leva ao cenário: {itemViews(shop.gate, taken).map((i) => i.label).join(', ')}
          </p>
        )}
        {items.length > 0 && !following && (
          <Button variant="secondary" className="mt-1" onClick={() => setEquipping(true)}>
            Levar ao cenário: {taken.length} de {items.length}
          </Button>
        )}
      </Panel>
      {notice && <Notice {...notice} />}
      {shown && <ItemSheet item={shown} character={c} shop={shop} onClose={() => setOpen(undefined)} onDone={setNotice} />}
      {equipping && <EquipSheet character={c} gate={shop.gate} onClose={() => setEquipping(false)} />}
    </>
  )
}
