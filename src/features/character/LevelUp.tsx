import { useState } from 'react'
import { addCharacterCard, levelUpCharacter } from '../../db/campaigns.ts'
import type { CharacterRow } from '../../db/database.ts'
import type { ClassView } from '../../reveal/index.ts'
import { cardChoices } from '../../rules/character.ts'
import { Button } from '../../ui/Button.tsx'
import { Panel } from '../../ui/Panel.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { cardInitiative, cardLevel, maxHp } from './content.ts'

/** Level up in town: the new maximum health and one new card of the new level or lower. `onDone` goes on to the perk. */
export function LevelUpSheet({ character: c, view, onDone, onClose }: { character: CharacterRow; view: ClassView; onDone: () => void; onClose: () => void }) {
  const level = c.level + 1
  const [cardId, setCardId] = useState<string>()
  const choices = cardChoices(view.abilities, level, c.cards)
  const chosen = choices.find((a) => String(a.cardId) === cardId)
  const before = maxHp(view, c.level)
  const after = maxHp(view, level)

  return (
    <Sheet
      title={`Subir para o nível ${level}`}
      onClose={onClose}
      footer={
        <Button
          main
          disabled={choices.length > 0 && !chosen}
          onClick={() => void levelUpCharacter(c.id, cardId).then(onDone)}
        >
          {chosen ? `Subir com ${chosen.label}` : choices.length > 0 ? 'Escolha a carta nova' : `Subir para o nível ${level}`}
        </Button>
      }
    >
      <p className="text-body">
        Vida máxima passa de {before ?? '–'} para {after ?? '–'}. O XP continua {c.xp}. Depois da carta, vem a vantagem adicional, que muda o baralho de modificadores.
      </p>
      <CardChoices title={`Uma carta nova, de nível ${level} ou menor`} choices={choices} value={cardId} onChange={setCardId} />
    </Sheet>
  )
}

/** A card for a level already reached, after advancing with the prosperity. */
export function CardPickSheet({ character: c, view, onClose }: { character: CharacterRow; view: ClassView; onClose: () => void }) {
  const [cardId, setCardId] = useState<string>()
  const choices = cardChoices(view.abilities, c.level, c.cards)
  const chosen = choices.find((a) => String(a.cardId) === cardId)
  return (
    <Sheet
      title="Carta nova"
      onClose={onClose}
      footer={
        <Button main disabled={!chosen} onClick={() => cardId && void addCharacterCard(c.id, cardId).then(onClose)}>
          {chosen ? `Ficar com ${chosen.label}` : 'Escolha a carta'}
        </Button>
      }
    >
      <CardChoices title={`De nível ${c.level} ou menor`} choices={choices} value={cardId} onChange={setCardId} />
    </Sheet>
  )
}

/** What the levels already reached still owe: ability cards up to the level and perks, which change the modifier deck. */
export function LevelDebts({ level, cards, perks, onCard, onPerk }: { level: number; cards: number; perks: number; onCard: () => void; onPerk?: () => void }) {
  if (cards === 0 && perks === 0) return null
  return (
    <Panel className="flex flex-col gap-2">
      <h2 className="font-display text-name font-bold">Falta escolher</h2>
      {cards > 0 && (
        <>
          <p className="text-body">
            {cards} {cards === 1 ? 'carta de habilidade' : 'cartas de habilidade'}, de nível {level} ou menor.
          </p>
          <Button variant="secondary" onClick={onCard}>
            Escolher carta
          </Button>
        </>
      )}
      {perks > 0 && onPerk && (
        <>
          <p className="text-body">
            {perks} {perks === 1 ? 'vantagem adicional, que muda' : 'vantagens adicionais, que mudam'} o baralho de modificadores.
          </p>
          <Button variant="secondary" onClick={onPerk}>
            Marcar vantagem
          </Button>
        </>
      )}
    </Panel>
  )
}

function CardChoices({
  title,
  choices,
  value,
  onChange,
}: {
  title: string
  choices: ClassView['abilities']
  value: string | undefined
  onChange: (id: string) => void
}) {
  return (
    <div role="radiogroup" aria-label={title} className="flex flex-col gap-2">
      <h3 className="text-strong font-bold">{title}</h3>
      {choices.length === 0 && <p className="text-support text-ink-soft">Não há outra carta para escolher.</p>}
      {choices.map((card) => {
        const id = String(card.cardId)
        const selected = id === value
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(id)}
            className={`flex min-h-main items-center gap-3 rounded-base border-2 px-3 text-left ${
              selected ? 'border-ink bg-ink text-on-accent' : 'border-ground bg-ground text-ink'
            }`}
          >
            <span className={`flex size-9 shrink-0 items-center justify-center rounded-base font-bold text-on-accent ${selected ? 'bg-accent' : 'bg-ink-soft'}`}>
              {cardLevel(card)}
            </span>
            <span className="min-w-0 flex-1 font-bold">{card.label}</span>
            <span className="text-support">iniciativa {cardInitiative(card)}</span>
          </button>
        )
      })}
    </div>
  )
}
