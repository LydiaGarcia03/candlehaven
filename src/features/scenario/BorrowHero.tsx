import { useLiveQuery } from 'dexie-react-hooks'
import { campaignCharacters, campaignDiscoveries, listCampaigns } from '../../db/campaigns.ts'
import type { CampaignRow } from '../../db/database.ts'
import type { Discoveries, RevealRef } from '../../reveal/index.ts'
import { takenItems } from '../../rules/items.ts'
import { Button } from '../../ui/Button.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { slotLookup } from '../character/items.ts'
import { borrowedLine, type BorrowedHero } from './borrowed.ts'
import { heroMaxHp, useGate } from './content.ts'

/** The characters of every campaign, for a one-off fight. It only changes them if the table applies it at the end. */
export function BorrowHero({ taken, full, onPick, onClose }: { taken: readonly { characterId?: string; classId: string }[]; full: boolean; onPick: (hero: BorrowedHero) => void; onClose: () => void }) {
  const campaigns = useLiveQuery(() => listCampaigns())
  return (
    <Sheet
      title="Personagens das campanhas"
      onClose={onClose}
      footer={
        <Button main tone="ink" onClick={onClose}>
          Pronto
        </Button>
      }
    >
      <p className="text-support text-ink-soft">Vai com o nível, os itens e as cartas da ficha. O que acontecer no combate não muda a ficha, a não ser que vocês apliquem no fim.</p>
      {campaigns?.map((c) => <CampaignHeroes key={c.id} campaign={c} taken={taken} full={full} onPick={onPick} />)}
    </Sheet>
  )
}

const NOTHING: Discoveries = { reveals: [], completedScenarios: [], prosperity: 1 }

function CampaignHeroes({ campaign, taken, full, onPick }: { campaign: CampaignRow; taken: readonly { characterId?: string; classId: string }[]; full: boolean; onPick: (hero: BorrowedHero) => void }) {
  const characters = useLiveQuery(() => campaignCharacters(campaign.id), [campaign.id])
  const discoveries = useLiveQuery(() => campaignDiscoveries(campaign.id), [campaign.id])
  const gate = useGate(discoveries ?? NOTHING)
  if (!characters || !discoveries || !gate) return null
  const heroes = characters.flatMap((c): BorrowedHero[] => {
    const known = gate.class(c.classId)
    const maxHp = heroMaxHp(gate, c.classId, c.level)
    if (known.locked || maxHp === undefined) return []
    const items = takenItems(c.equipped, c.items, slotLookup(gate), c.level)
    const reveals: RevealRef[] = [{ kind: 'class', id: c.classId }, ...items.map((id): RevealRef => ({ kind: 'item', id }))]
    return [{ characterId: c.id, classId: c.classId, classLabel: known.content.label, name: c.name, level: c.level, maxHp, items, campaignName: campaign.name, reveals }]
  })
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-strong font-bold break-words">{campaign.name}</h3>
      {heroes.length === 0 && <p className="text-support text-ink-soft">Nenhum personagem nesta campanha.</p>}
      {heroes.map((hero) => {
        const going = taken.some((t) => t.characterId === hero.characterId)
        const clash = !going && taken.some((t) => t.classId === hero.classId)
        return (
          <button
            key={hero.characterId}
            type="button"
            disabled={going || clash || full}
            onClick={() => onPick(hero)}
            className="flex min-h-touch items-center gap-3 rounded-base bg-ground px-4 py-2 text-left text-ink disabled:opacity-60"
          >
            <span className="min-w-0 flex-1">
              <span className="block text-strong font-bold break-words">{hero.name}</span>
              <span className="block text-support text-ink-soft">{borrowedLine(hero)}</span>
            </span>
            <span className="shrink-0 text-support font-bold">{going ? 'Já vai' : clash ? 'Classe em uso' : full ? 'Grupo cheio' : 'Usar'}</span>
          </button>
        )
      })}
    </section>
  )
}
