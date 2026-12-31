import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { useParams } from 'react-router'
import { getCharacter, updateCharacter } from '../../db/campaigns.ts'
import { cardPool, pendingCards, toggleHandCard } from '../../rules/character.ts'
import { Screen } from '../../ui/Screen.tsx'
import { Segmented } from '../../ui/Segmented.tsx'
import { useCampaignGate } from '../campaign/content.ts'
import { useFollowing } from '../share/following.ts'
import { Sheet } from '../../ui/Sheet.tsx'
import { CardCarousel, CardLineText } from './AbilityCard.tsx'
import { byInitiative, classView } from './content.ts'
import { CardPickSheet, LevelDebts } from './LevelUp.tsx'

type Filter = 'all' | 'in' | 'out'

/** Choose the cards for the hand from the pool. Each tap on a box saves; a tap on the name opens the card. */
export function HandScreen() {
  const { characterId = '' } = useParams()
  const character = useLiveQuery(() => getCharacter(characterId), [characterId])
  const gate = useCampaignGate(character?.campaignId)
  const following = useFollowing(character?.campaignId)
  const [filter, setFilter] = useState<Filter>()
  const [card, setCard] = useState<number>()
  const [picking, setPicking] = useState(false)
  if (!character || !gate) return null
  const view = classView(gate, character.classId)
  if (!view) return null

  const hand = character.hand ?? []
  // Whoever only follows wants to see the hand, not to choose it.
  const showing = filter ?? (following ? 'in' : 'all')
  const pool = byInitiative(cardPool(view.abilities, character.cards))
  const shown = pool.filter((card) => {
    const inHand = hand.includes(String(card.cardId))
    return showing === 'all' || (showing === 'in' ? inHand : !inHand)
  })

  return (
    <Screen
      title="Cartas da mão"
      subtitle={`${character.name} · nível ${character.level}`}
      back={{ to: `/personagens/${character.id}`, label: 'Voltar à ficha' }}
    >
      {!following && <LevelDebts level={character.level} cards={pendingCards(character.level, character.cards)} perks={0} onCard={() => setPicking(true)} />}
      <Segmented
        label="Mostrar"
        options={[
          { value: 'all', label: 'Todas' },
          { value: 'in', label: 'Na mão' },
          { value: 'out', label: 'Fora' },
        ]}
        value={showing}
        onChange={setFilter}
      />
      <ul className="border-t border-line">
        {shown.map((card) => {
          const id = String(card.cardId)
          const on = hand.includes(id)
          const full = !on && hand.length >= view.handSize
          return (
            <li key={id} className="flex items-center border-b border-line">
              <button
                type="button"
                role="checkbox"
                aria-checked={on}
                aria-label={card.label}
                disabled={full || following}
                onClick={() => void updateCharacter(character.id, (row) => ({ hand: [...toggleHandCard(row.hand ?? [], id, view.handSize)] }))}
                className={`flex min-h-main w-touch shrink-0 items-center text-ink ${following ? '' : 'disabled:opacity-50'}`}
              >
                <span
                  className={`flex size-7 shrink-0 items-center justify-center rounded-base border-2 font-bold ${
                    on ? 'border-accent bg-accent text-on-accent' : 'border-outline'
                  }`}
                  aria-hidden="true"
                >
                  {on ? '✓' : ''}
                </span>
              </button>
              <button type="button" aria-haspopup="dialog" onClick={() => setCard(card.cardId)} className="flex min-h-main min-w-0 flex-1 items-center gap-2 py-2 text-left text-ink">
                <CardLineText card={card} />
              </button>
            </li>
          )
        })}
      </ul>
      <div className="sticky bottom-(--nav-height) z-10 mt-auto flex items-center gap-3 border-t border-line bg-ground pt-3" role="status">
        <span className="flex-1 text-strong font-bold">
          {hand.length} de {view.handSize} na mão
        </span>
        {!following && <span className="text-support text-ink-soft">Salva a cada toque</span>}
      </div>
      {picking && <CardPickSheet character={character} view={view} onClose={() => setPicking(false)} />}
      {card !== undefined && (
        <Sheet tall title="Cartas" onClose={() => setCard(undefined)}>
          <CardCarousel cards={shown} view={view} start={card} />
        </Sheet>
      )}
    </Screen>
  )
}
