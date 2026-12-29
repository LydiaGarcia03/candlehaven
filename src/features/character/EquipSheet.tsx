import { updateCharacter } from '../../db/campaigns.ts'
import type { CharacterRow } from '../../db/database.ts'
import type { Gate } from '../../reveal/index.ts'
import { canEquip, takenItems, toggleTaken } from '../../rules/items.ts'
import { CheckRow } from '../../ui/CheckRow.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { itemText, itemViews, limitsText, minusOneText, slotLabel, slotLookup } from './items.ts'

/** Which owned items go into the next scenario, within the limits. Every tap saves; the choice stays for the next one. */
export function EquipSheet({ character: c, gate, onClose }: { character: CharacterRow; gate: Gate; onClose: () => void }) {
  const slotOf = slotLookup(gate)
  const taken = takenItems(c.equipped, c.items, slotOf, c.level)
  const minusOne = minusOneText(itemViews(gate, taken).reduce((sum, i) => sum + (i.minusOne ?? 0), 0))

  return (
    <Sheet title={`Itens de ${c.name}`} onClose={onClose}>
      <p className="text-support text-ink-soft">Dá para levar {limitsText(c.level)} Durante o cenário, a escolha não muda.</p>
      <div className="flex flex-col divide-y divide-line">
        {itemViews(gate, c.items).map((item) => {
          const id = String(item.id)
          const on = taken.includes(id)
          const fits = on || canEquip(taken, id, slotOf, c.level)
          return (
            <CheckRow
              key={id}
              title={item.label}
              checked={on}
              disabled={!fits}
              onToggle={() =>
                void updateCharacter(c.id, (row) => ({ equipped: [...toggleTaken(takenItems(row.equipped, row.items, slotOf, row.level), id, slotOf, row.level)] }))
              }
            >
              {slotLabel(item)}. {fits ? itemText(item) : 'Sem espaço: tire outro primeiro.'}
            </CheckRow>
          )
        })}
      </div>
      {minusOne && <p className="text-body font-bold">{minusOne}</p>}
    </Sheet>
  )
}
