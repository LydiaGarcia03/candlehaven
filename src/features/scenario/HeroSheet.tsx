import { useLiveQuery } from 'dexie-react-hooks'
import { useLayoutEffect, useRef, useState } from 'react'
import { getCharacter } from '../../db/campaigns.ts'
import { extraAbilityCards } from '../../rules/campaign.ts'
import { baseCards, cardPool, cardsUpTo, markedPerks } from '../../rules/character.ts'
import type { HeroFigure } from '../../rules/combat.ts'
import { ForwardIcon } from '../../ui/icons.tsx'
import { Panel } from '../../ui/Panel.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { CardCarousel, CardList } from '../character/AbilityCard.tsx'
import { byInitiative, classView } from '../character/content.ts'
import { itemText, itemViews, usageText } from '../character/items.ts'
import { perkText, type PerkData } from '../character/perk-text.ts'
import { PersonalQuestBlock } from '../character/PersonalQuest.tsx'
import { useSettings } from '../settings/useSettings.ts'
import { useCombat } from './combat-context.ts'

type Step = 'sheet' | 'cards' | number

/**
 * The character sheet over the fight, only to look at: sheet, then the hand, then one card.
 * Nothing here changes the fight or the character.
 */
export function HeroSheet({ hero, onClose }: { hero: HeroFigure; onClose: () => void }) {
  const { gate } = useCombat()
  const character = useLiveQuery(async () => (hero.characterId ? ((await getCharacter(hero.characterId)) ?? null) : null), [hero.characterId])
  const { myCharacters } = useSettings()
  const [step, setStep] = useState<Step>('sheet')
  const scroll = useRef<HTMLDivElement>(null)
  /** Where the list was when a card opened over it. */
  const listPlace = useRef(0)
  const shown = useRef<Step>(step)

  useLayoutEffect(() => {
    if (shown.current === step || !scroll.current) return
    scroll.current.scrollTop = step === 'cards' && typeof shown.current === 'number' ? listPlace.current : 0
    shown.current = step
    // What was tapped is gone: without this the focus would leave the panel.
    scroll.current.closest<HTMLElement>('[role=dialog]')?.focus({ preventScroll: true })
  }, [step])

  const view = classView(gate, hero.classId)
  if (character === undefined || !view) return null

  // A new hero of a one-off fight has no sheet behind it: every card its level allows, and how many of them to take.
  const hand = character?.hand ?? []
  const cards = byInitiative(character ? cardPool(view.abilities, character.cards).filter((c) => hand.includes(String(c.cardId))) : cardsUpTo(view.abilities, hero.level))
  const extra = character ? 0 : extraAbilityCards(hero.level)
  const cardsTitle = character ? 'Cartas da mão' : extra > 0 ? 'Cartas da classe' : 'Cartas iniciais'
  const openCard = (id: number) => {
    listPlace.current = scroll.current?.scrollTop ?? 0
    setStep(id)
  }
  const back =
    step === 'sheet'
      ? {}
      : { back: step === 'cards' ? { label: `Ficha de ${hero.name}`, onClick: () => setStep('sheet') } : { label: cardsTitle, onClick: () => setStep('cards') } }

  return (
    <Sheet tall title={step === 'sheet' ? hero.name : cardsTitle} onClose={onClose} scrollRef={scroll} {...back}>
      {step === 'cards' && (
        <>
          <h2 className="font-display text-hero-name font-bold">{cardsTitle}</h2>
          {extra === 0 ? (
            <CardList cards={cards} onOpen={openCard} />
          ) : (
            <>
              <p className="text-body">
                Todas as iniciais e mais {extra} à escolha, uma por nível acima do 1. Leve {view.handSize} para o cenário.
              </p>
              <h3 className="text-strong font-bold">Iniciais, de nível 1 e X</h3>
              <CardList cards={baseCards(cards)} onOpen={openCard} />
              {Array.from({ length: extra }, (_, i) => i + 2).map((level) => (
                <section key={level} aria-label={`Nível ${level}`} className="flex flex-col gap-2">
                  <h3 className="text-strong font-bold">Nível {level}</h3>
                  <CardList cards={cards.filter((c) => Number(c.level) === level)} onOpen={openCard} />
                </section>
              ))}
            </>
          )}
        </>
      )}
      {typeof step === 'number' && <CardCarousel cards={cards} view={view} start={step} />}
      {step === 'sheet' && (
        <>
          <p className="text-support text-ink-soft">
            {view.label === hero.name ? '' : `${view.label}, `}nível {hero.level}
            {character ? `, ${character.xp} XP na campanha` : ''}
          </p>
          <div className="grid grid-cols-3 gap-2">
            <Tile value={hero.maxHp} label="de vida" />
            <Tile value={view.handSize} label="cartas na mão" />
            {character && <Tile value={character.gold} label="de ouro" />}
          </div>

          <button
            type="button"
            disabled={cards.length === 0}
            onClick={() => setStep('cards')}
            className="flex min-h-main shrink-0 items-center gap-3 rounded-base bg-ground p-4 text-left text-ink"
          >
            <span className="min-w-0 flex-1">
              <span className="block font-display text-name font-bold">{cardsTitle}</span>
              <span className="block text-support text-ink-soft">
                {!character
                  ? extra > 0
                    ? `As de nível 1 e X, e mais ${extra} à escolha até o nível ${hero.level}`
                    : 'No modo casual, as cartas de nível 1 e X da classe'
                  : cards.length === 0
                    ? 'Nenhuma ainda. Escolha na ficha, em Personagens.'
                    : `${cards.length} de ${view.handSize} escolhidas`}
              </span>
            </span>
            {cards.length > 0 && <ForwardIcon />}
          </button>

          {(hero.items?.length ?? 0) > 0 && (
            <Panel inset className="flex flex-col gap-2">
              <h3 className="font-display text-name font-bold">Itens levados</h3>
              <ul className="flex flex-col gap-2">
                {itemViews(gate, hero.items ?? []).map((item) => (
                  <li key={item.id}>
                    <span className="block text-strong font-bold">{item.label}</span>
                    <span className="block text-support text-ink-soft">
                      {itemText(item)} {usageText(item)}
                    </span>
                  </li>
                ))}
              </ul>
            </Panel>
          )}

          {character && markedPerks(character.perks) > 0 && (
            <Panel inset className="flex flex-col gap-2">
              <h3 className="font-display text-name font-bold">Vantagens adicionais</h3>
              <ul className="flex flex-col gap-1 text-support">
                {view.perks.map((perk, i) => {
                  const times = character.perks[i] ?? 0
                  return (
                    times > 0 && (
                      <li key={i}>
                        {perkText(perk as PerkData, (key) => view.perkLabels[key])}
                        {times > 1 ? ` (${times} vezes)` : ''}
                      </li>
                    )
                  )
                })}
              </ul>
            </Panel>
          )}

          {extra > 0 && (
            <Panel inset className="flex flex-col gap-2">
              <h3 className="font-display text-name font-bold">Vantagens adicionais</h3>
              <p className="text-body">
                {extra} à escolha, uma por nível acima do 1. Cada uma muda o baralho de modificadores antes do cenário.
              </p>
              <ul className="flex flex-col gap-1 text-support">
                {view.perks.map((perk, i) => (
                  <li key={i}>
                    {perkText(perk as PerkData, (key) => view.perkLabels[key])}
                    {perk.count > 1 ? ` (até ${perk.count} vezes)` : ''}
                  </li>
                ))}
              </ul>
            </Panel>
          )}

          {character?.personalQuest !== undefined && <PersonalQuestBlock gate={gate} questId={character.personalQuest} owner={character.player || character.name} mine={myCharacters.includes(character.id)} />}
        </>
      )}
    </Sheet>
  )
}

function Tile({ value, label }: { value: number; label: string }) {
  return (
    <div className="rounded-base bg-ground px-3 py-2">
      <span className="block font-display text-name font-bold tabular-nums">{value}</span>
      <span className="block text-support text-ink-soft">{label}</span>
    </div>
  )
}
