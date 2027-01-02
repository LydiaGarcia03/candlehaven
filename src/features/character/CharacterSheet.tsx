import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import { advanceToCampaignProsperity, getCampaign, getCharacter, setPersonalQuest, updateCharacter } from '../../db/campaigns.ts'
import type { CharacterRow } from '../../db/database.ts'
import { setMyCharacter } from '../../db/settings.ts'
import type { ClassView } from '../../reveal/index.ts'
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
import { cardPool, markedPerks, pendingCards } from '../../rules/character.ts'
import { useBack } from '../../ui/back.ts'
import { BackLink } from '../../ui/BackLink.tsx'
import { Button } from '../../ui/Button.tsx'
import { Candle } from '../../ui/Candle.tsx'
import { SmallCheck } from '../../ui/CheckMark.tsx'
import { Notice } from '../../ui/Notice.tsx'
import { HeroPanel, Panel } from '../../ui/Panel.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { useCampaignGate } from '../campaign/content.ts'
import { useSettings } from '../settings/useSettings.ts'
import { useFollowing } from '../share/following.ts'
import { Stepper } from '../scenario/Stepper.tsx'
import { CardsBlockText } from './CardsBlock.tsx'
import { byInitiative, cardInitiative, classView, maxHp } from './content.ts'
import { ItemsBlock } from './ItemsBlock.tsx'
import { CardPickSheet, LevelDebts, LevelUpSheet } from './LevelUp.tsx'
import { ModifierDeckBlock, ModifierDeckSheet } from './ModifierDeck.tsx'
import { PerksSheet } from './PerksSheet.tsx'
import { MissingQuestBlock, PersonalQuestBlock } from './PersonalQuest.tsx'

type Open = 'xp' | 'gold' | 'perks' | 'deck' | 'levelUp' | 'pickCard'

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
  if (character.status === 'retired') return <Navigate to={`/personagens/${character.id}/aposentadoria`} replace />
  return <CharacterView character={character} />
}

function CharacterView({ character: c }: { character: CharacterRow }) {
  const gate = useCampaignGate(c.campaignId)
  const following = useFollowing(c.campaignId)
  const campaign = useLiveQuery(() => getCampaign(c.campaignId), [c.campaignId])
  const mine = useSettings().myCharacters.includes(c.id)
  const [open, setOpen] = useState<Open>()
  /** The card just recorded here, while it can be taken back. */
  const [newQuest, setNewQuest] = useState<string>()
  const back = useBack({ to: '/personagens', label: 'Personagens' })
  if (!gate || !campaign) return null
  const view = classView(gate, c.classId)
  if (!view) return null

  const next = nextLevelXp(c.level)
  const from = xpForLevel(c.level)
  const progress = next === undefined ? 1 : Math.min(1, Math.max(0, (c.xp - from) / (next - from)))
  const levelUp = canLevelUp(c.level, c.xp)
  const prosperity = prosperityLevel(campaign.prosperityMarks)
  const earned = perksEarned(c.level, c.checkmarks, c.retiredBefore)
  const toMark = Math.max(0, earned - markedPerks(c.perks))
  const cardsToPick = pendingCards(c.level, c.cards)
  const save = (change: (row: CharacterRow) => Partial<CharacterRow>) => void updateCharacter(c.id, change)

  const xpBar = (
    <>
      <span className="flex w-full justify-between text-support font-bold">
        <span>{c.xp} XP</span>
        <span>{next === undefined ? 'Nível máximo' : levelUp ? `Chegou aos ${next} do nível ${c.level + 1}` : `Nível ${c.level + 1} com ${next}`}</span>
      </span>
      <span className="h-3 w-full overflow-hidden rounded-full bg-on-accent/25" aria-hidden="true">
        <span className="block h-3 bg-on-accent" style={{ width: `${Math.round(progress * 100)}%` }} />
      </span>
    </>
  )

  return (
    <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-3 px-screen pt-4 pb-4">
      <BackLink to={back.to} label={back.label} />

      <HeroPanel className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between gap-3">
          <h1 className="min-w-0 font-display text-sheet font-bold break-words">{c.name}</h1>
          <span className="shrink-0 text-strong font-bold">Nível {c.level}</span>
        </div>
        {following ? (
          <div className="flex flex-col gap-1.5">{xpBar}</div>
        ) : (
          <button type="button" onClick={() => setOpen('xp')} className="flex flex-col gap-1.5 text-left" aria-label={`XP: ${c.xp}. Mudar XP`}>
            {xpBar}
          </button>
        )}
        {/* A small line with a full touch area: the margins take back its height. */}
        <button type="button" aria-pressed={mine} onClick={() => void setMyCharacter(c.id, !mine)} className="-mt-2 -mb-4 flex min-h-touch items-center gap-1.5 self-start pr-3 text-left text-small">
          {mine && <SmallCheck />}
          <span className={mine ? '' : 'underline underline-offset-3'}>{mine ? 'Sua personagem' : 'É a sua personagem?'}</span>
        </button>
        {levelUp && !following && (
          <>
            <Button tone="ground" className="mt-3" onClick={() => setOpen('levelUp')}>
              Subir para o nível {c.level + 1}
            </Button>
            <p className="text-support">Só na cidade, entre cenários.</p>
          </>
        )}
      </HeroPanel>

      {c.level < prosperity && !following && (
        <Panel className="flex flex-col gap-2">
          <p className="text-body">
            A prosperidade está em {prosperity}. {c.name} pode ir direto ao nível {prosperity}, com o XP mínimo dele.
          </p>
          <Button variant="secondary" onClick={() => void advanceToCampaignProsperity(c.id)}>
            Ir ao nível {prosperity}
          </Button>
        </Panel>
      )}

      {!following && <LevelDebts level={c.level} cards={cardsToPick} perks={toMark} onCard={() => setOpen('pickCard')} onPerk={() => setOpen('perks')} />}

      <div className="grid grid-cols-3 gap-2">
        <Tile value={maxHp(view, c.level) ?? '–'} label="de vida" />
        <Tile value={view.handSize} label="cartas na mão" />
        <Tile value={c.gold} label="de ouro" onClick={following ? undefined : () => setOpen('gold')} />
      </div>

      <section aria-label="Cartas" className="flex flex-col gap-2">
        <h2 className="-mb-1 text-support font-bold text-ink-soft">Cartas</h2>
        {(!following || (c.hand && c.hand.length > 0)) && <HandBlock character={c} view={view} />}
        <ModifierDeckBlock character={c} view={view} onOpen={() => setOpen('deck')} />
      </section>
      <PerksBlock character={c} onOpen={() => setOpen('perks')} />

      <ItemsBlock character={c} />

      {c.personalQuest === undefined && !following && (
        <MissingQuestBlock
          gate={gate}
          onQuest={(questId) => {
            setNewQuest(questId)
            void setPersonalQuest(c.id, questId)
          }}
        />
      )}
      {c.personalQuest !== undefined && c.personalQuest === newQuest && !following && (
        <Notice text={`Missão pessoal: carta ${newQuest}.`} onUndo={() => void setPersonalQuest(c.id, undefined)} />
      )}
      {c.personalQuest !== undefined && <PersonalQuestBlock gate={gate} questId={c.personalQuest} owner={c.player || c.name} mine={mine} retireTo={following ? undefined : `/personagens/${c.id}/aposentadoria`} />}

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
      {open === 'perks' && <PerksSheet character={c} view={view} onDeck={() => setOpen('deck')} onClose={() => setOpen(undefined)} />}
      {open === 'deck' && <ModifierDeckSheet character={c} view={view} gate={gate} onPerks={() => setOpen('perks')} onClose={() => setOpen(undefined)} />}
      {open === 'levelUp' && <LevelUpSheet character={c} view={view} onDone={() => setOpen('perks')} onClose={() => setOpen(undefined)} />}
      {open === 'pickCard' && <CardPickSheet character={c} view={view} onClose={() => setOpen(undefined)} />}
    </div>
  )
}

function Tile({ value, label, onClick }: { value: number | string; label: string; onClick?: (() => void) | undefined }) {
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

/** The ability cards taken to the scenario: how many, and how fast and slow they are. */
function HandBlock({ character: c, view }: { character: CharacterRow; view: ClassView }) {
  const hand = c.hand ?? []
  const cards = byInitiative(cardPool(view.abilities, c.cards).filter((card) => hand.includes(String(card.cardId))))
  const first = cards[0]
  const last = cards.at(-1)
  return (
    <Link to={`/personagens/${c.id}/cartas`}>
      <CardsBlockText pile={String(hand.length)} title="Cartas da mão">
        <span className="block text-support text-ink-soft">{hand.length === 0 ? `Escolha ${view.handSize} para levar` : `${hand.length} de ${view.handSize} escolhidas`}</span>
        {first && last && (
          <span className="block text-support text-ink-soft">{first === last ? `Iniciativa ${cardInitiative(first)}` : `Iniciativas de ${cardInitiative(first)} a ${cardInitiative(last)}`}</span>
        )}
      </CardsBlockText>
    </Link>
  )
}

/** Battle goal checkmarks in candles: three to a perk. */
function PerksBlock({ character: c, onOpen }: { character: CharacterRow; onOpen: () => void }) {
  const missing = checkmarksToNextPerk(c.checkmarks)
  const lit = missing === undefined ? CHECKMARKS_PER_PERK : CHECKMARKS_PER_PERK - missing
  const first = perksFromCheckmarks(c.checkmarks) === 0
  const line =
    missing === undefined
      ? 'As marcas já deram todas as vantagens adicionais'
      : `Falta${missing === 1 ? '' : 'm'} ${missing} ${missing === 1 ? 'marca' : 'marcas'} para a ${first ? 'primeira' : 'próxima'}`
  return (
    <button type="button" onClick={onOpen} className="flex items-center gap-3 rounded-base bg-surface px-4 py-3 text-left text-ink">
      <span className="min-w-0 flex-1">
        <span className="block font-display text-name font-bold">Vantagens adicionais</span>
        <span className="block text-support text-ink-soft">{line}</span>
      </span>
      <span className="flex shrink-0 items-end gap-1" role="img" aria-label={`${c.checkmarks} marcas de objetivo`}>
        {Array.from({ length: CHECKMARKS_PER_PERK }, (_, i) => (
          <Candle key={i} state={i < lit ? 'strong' : 'inert'} size="mark" />
        ))}
      </span>
    </button>
  )
}
