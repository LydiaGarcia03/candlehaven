import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { advanceToCampaignProsperity, getCampaign, getCharacter, updateCharacter } from '../../db/campaigns.ts'
import type { CharacterRow } from '../../db/database.ts'
import type { Gate } from '../../reveal/index.ts'
import {
  canLevelUp,
  checkmarksToNextPerk,
  nextLevelXp,
  perksEarned,
  perksFromCheckmarks,
  prosperityLevel,
  xpForLevel,
  CHECKMARKS_PER_PERK,
} from '../../rules/campaign.ts'
import { markedPerks, pendingCards } from '../../rules/character.ts'
import { Button } from '../../ui/Button.tsx'
import { buttonClasses } from '../../ui/buttonClasses.ts'
import { Candle } from '../../ui/Candle.tsx'
import { HeroPanel, Panel } from '../../ui/Panel.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { useCampaignGate } from '../campaign/content.ts'
import { Stepper } from '../scenario/Stepper.tsx'
import { classView, maxHp } from './content.ts'
import { CardPickSheet, LevelUpSheet } from './LevelUp.tsx'
import { PerksSheet } from './PerksSheet.tsx'
import { PersonalQuestBlock } from './PersonalQuest.tsx'

type Open = 'xp' | 'gold' | 'perks' | 'levelUp' | 'pickCard'

/** The character sheet (image 4), with "Subir para o nível N" in the highlight when the XP allows it. */
export function CharacterSheet() {
  const { characterId = '' } = useParams()
  const character = useLiveQuery(async () => (await getCharacter(characterId)) ?? null, [characterId])
  if (character === null) {
    return (
      <Screen title="Personagem não encontrado" back={{ to: '/personagens', label: 'Personagens' }}>
        <p className="text-body">Ele pode ter sido apagado junto com a campanha.</p>
      </Screen>
    )
  }
  if (!character) return null
  return <CharacterView character={character} />
}

function CharacterView({ character: c }: { character: CharacterRow }) {
  const gate = useCampaignGate(c.campaignId)
  const campaign = useLiveQuery(() => getCampaign(c.campaignId), [c.campaignId])
  const [open, setOpen] = useState<Open>()
  if (!gate || !campaign) return null
  const view = classView(gate, c.classId)
  if (!view) return null

  const next = nextLevelXp(c.level)
  const from = xpForLevel(c.level)
  const progress = next === undefined ? 1 : Math.min(1, Math.max(0, (c.xp - from) / (next - from)))
  const levelUp = canLevelUp(c.level, c.xp)
  const prosperity = prosperityLevel(campaign.prosperityMarks)
  const earned = perksEarned(c.level, c.checkmarks)
  const toMark = Math.max(0, earned - markedPerks(c.perks))
  const cardsToPick = pendingCards(c.level, c.cards)
  const save = (change: (row: CharacterRow) => Partial<CharacterRow>) => void updateCharacter(c.id, change)

  return (
    <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-3 px-screen pt-4 pb-4">
      <Link to="/personagens" className={`${buttonClasses({ variant: 'text' })} self-start`}>
        Personagens
      </Link>

      <HeroPanel className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between gap-3">
          <h1 className="min-w-0 font-display text-sheet font-bold break-words">{c.name}</h1>
          <span className="shrink-0 text-strong font-bold">Nível {c.level}</span>
        </div>
        <button type="button" onClick={() => setOpen('xp')} className="flex flex-col gap-1.5 text-left" aria-label={`XP: ${c.xp}. Mudar XP`}>
          <span className="flex w-full justify-between text-support font-bold">
            <span>{c.xp} XP</span>
            <span>{next === undefined ? 'Nível máximo' : levelUp ? `Chegou aos ${next} do nível ${c.level + 1}` : `Nível ${c.level + 1} com ${next}`}</span>
          </span>
          <span className="h-3 w-full overflow-hidden rounded-full bg-on-accent/25" aria-hidden="true">
            <span className="block h-3 bg-on-accent" style={{ width: `${Math.round(progress * 100)}%` }} />
          </span>
        </button>
        {levelUp && (
          <>
            <Button tone="ground" className="mt-1" onClick={() => setOpen('levelUp')}>
              Subir para o nível {c.level + 1}
            </Button>
            <p className="text-support">Só na cidade, entre cenários.</p>
          </>
        )}
      </HeroPanel>

      {c.level < prosperity && (
        <Panel className="flex flex-col gap-2">
          <p className="text-body">
            A prosperidade está em {prosperity}. {c.name} pode ir direto ao nível {prosperity}, com o XP mínimo dele.
          </p>
          <Button variant="secondary" onClick={() => void advanceToCampaignProsperity(c.id)}>
            Ir ao nível {prosperity}
          </Button>
        </Panel>
      )}

      <div className="grid grid-cols-3 gap-2">
        <Tile value={maxHp(view, c.level) ?? '–'} label="de vida" />
        <Tile value={view.handSize} label="cartas na mão" />
        <Tile value={c.gold} label="de ouro" onClick={() => setOpen('gold')} />
      </div>

      <PerksBlock character={c} toMark={toMark} onOpen={() => setOpen('perks')} />

      {cardsToPick > 0 && (
        <Panel className="flex flex-col gap-2">
          <p className="text-body">
            Falta escolher {cardsToPick} {cardsToPick === 1 ? 'carta' : 'cartas'} dos níveis que {c.name} já tem.
          </p>
          <Button variant="secondary" onClick={() => setOpen('pickCard')}>
            Escolher carta
          </Button>
        </Panel>
      )}

      <ItemsBlock gate={gate} items={c.items} />

      {c.personalQuest !== undefined && <PersonalQuestBlock gate={gate} questId={c.personalQuest} owner={c.player || c.name} />}

      <Link to={`/personagens/${c.id}/cartas`} className={buttonClasses({ variant: 'secondary' })}>
        {c.hand && c.hand.length > 0 ? `Cartas da mão: ${c.hand.length} de ${view.handSize}` : `Escolher as ${view.handSize} cartas da mão`}
      </Link>

      {open === 'xp' && (
        <Sheet title={`XP de ${c.name}`} onClose={() => setOpen(undefined)}>
          <Stepper
            label="XP"
            value={c.xp}
            min={from}
            max={999}
            onChange={(xp) => save(() => ({ xp }))}
            note={`Não fica abaixo de ${from}, o mínimo do nível ${c.level}.`}
          />
        </Sheet>
      )}
      {open === 'gold' && (
        <Sheet title={`Ouro de ${c.name}`} onClose={() => setOpen(undefined)}>
          <Stepper label="Ouro" value={c.gold} min={0} max={9999} onChange={(gold) => save(() => ({ gold }))} />
        </Sheet>
      )}
      {open === 'perks' && <PerksSheet character={c} view={view} onClose={() => setOpen(undefined)} />}
      {open === 'levelUp' && <LevelUpSheet character={c} view={view} onClose={() => setOpen(undefined)} />}
      {open === 'pickCard' && <CardPickSheet character={c} view={view} onClose={() => setOpen(undefined)} />}
    </div>
  )
}

function Tile({ value, label, onClick }: { value: number | string; label: string; onClick?: () => void }) {
  const body = (
    <>
      <span className="block font-display text-name font-bold tabular-nums">{value}</span>
      <span className="block text-support text-ink-soft">{label}</span>
    </>
  )
  if (!onClick) return <div className="rounded-base bg-surface px-3 py-2">{body}</div>
  return (
    <button type="button" onClick={onClick} className="rounded-base bg-surface px-3 py-2 text-left text-ink">
      {body}
    </button>
  )
}

/** Battle goal checkmarks in candles: three to a perk. */
function PerksBlock({ character: c, toMark, onOpen }: { character: CharacterRow; toMark: number; onOpen: () => void }) {
  const missing = checkmarksToNextPerk(c.checkmarks)
  const lit = missing === undefined ? CHECKMARKS_PER_PERK : CHECKMARKS_PER_PERK - missing
  const first = perksFromCheckmarks(c.checkmarks) === 0
  const line =
    missing === undefined
      ? 'As marcas já deram todos os privilégios'
      : `Falta${missing === 1 ? '' : 'm'} ${missing} ${missing === 1 ? 'marca' : 'marcas'} para o ${first ? 'primeiro' : 'próximo'}`
  return (
    <button type="button" onClick={onOpen} className="flex items-center gap-3 rounded-base bg-surface px-4 py-3 text-left text-ink">
      <span className="min-w-0 flex-1">
        <span className="block font-display text-name font-bold">Privilégios</span>
        <span className="block text-support text-ink-soft">{line}</span>
        {toMark > 0 && (
          <span className="mt-1 block text-support font-bold text-accent">
            {toMark} {toMark === 1 ? 'privilégio para marcar' : 'privilégios para marcar'}
          </span>
        )}
      </span>
      <span className="flex shrink-0 items-end gap-1" role="img" aria-label={`${c.checkmarks} marcas de objetivo`}>
        {Array.from({ length: CHECKMARKS_PER_PERK }, (_, i) => (
          <Candle key={i} state={i < lit ? 'strong' : 'inert'} size="mark" />
        ))}
      </span>
    </button>
  )
}

function ItemsBlock({ gate, items }: { gate: Gate; items: readonly string[] }) {
  return (
    <Panel className="flex flex-col gap-2">
      <h2 className="font-display text-name font-bold">Itens</h2>
      {items.length === 0 ? (
        <p className="text-support text-ink-soft">Nenhum item ainda. A loja chega na próxima versão do app.</p>
      ) : (
        items.map((id) => {
          const item = gate.item(id)
          return (
            <p key={id} className="text-body font-bold">
              {item.locked ? `Item ${id}` : item.content.label}
            </p>
          )
        })
      )}
    </Panel>
  )
}

