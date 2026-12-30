import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { MODIFIER_LABELS } from '../../content/glossary.ts'
import { campaignCharacters, setPlayerNumber } from '../../db/campaigns.ts'
import type { CharacterRow } from '../../db/database.ts'
import type { ClassView, Gate } from '../../reveal/index.ts'
import { takenItems } from '../../rules/items.ts'
import { BASE_DECK_SIZE, modifierDeck, PLAYER_NUMBERS, type DeckPerk } from '../../rules/modifier-deck.ts'
import { Button } from '../../ui/Button.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { useFollowing } from '../share/following.ts'
import { itemViews, slotLookup } from './items.ts'
import { cardDetail, ignoresItemEffects, type PerkData } from './perk-text.ts'

const cardsText = (n: number) => `${n} ${n === 1 ? 'carta' : 'cartas'}`
const modifierLabel = (type: string) => (type === 'null' ? 'Nulo' : (MODIFIER_LABELS[type] ?? type))

function NumberBadge({ number }: { number: number | undefined }) {
  return (
    <span aria-hidden="true" className="flex size-12 shrink-0 items-center justify-center rounded-base bg-ink font-display text-name font-bold text-on-accent">
      {number ?? '?'}
    </span>
  )
}

/** On the character sheet: the player number, the size of the deck and what the class changed. */
export function ModifierDeckBlock({ character: c, view, onOpen }: { character: CharacterRow; view: ClassView; onOpen: () => void }) {
  const deck = modifierDeck(view.perks as DeckPerk[], c.perks)
  const out = BASE_DECK_SIZE - deck.baseCount
  return (
    <button type="button" onClick={onOpen} className="flex items-center gap-3 rounded-base bg-surface px-4 py-3 text-left text-ink">
      <NumberBadge number={c.playerNumber} />
      <span className="min-w-0 flex-1">
        <span className="block font-display text-name font-bold break-words">Baralho de modificadores</span>
        <span className="block text-support text-ink-soft">
          {c.playerNumber ? `Jogador ${c.playerNumber}` : 'Sem número de jogador'} · {cardsText(deck.total)}
        </span>
        <span className="block text-support text-ink-soft">
          {deck.addedCount + out === 0 ? 'Ainda igual ao baralho base' : `${deck.addedCount} da classe, ${out} do base ${out === 1 ? 'saiu' : 'saíram'}`}
        </span>
      </span>
    </button>
  )
}

/** The whole deck, worked out from the marked perks: only to compare with the one on the table. */
export function ModifierDeckSheet({ character: c, view, gate, onPerks, onClose }: { character: CharacterRow; view: ClassView; gate: Gate; onPerks: () => void; onClose: () => void }) {
  const following = useFollowing(c.campaignId)
  const [picking, setPicking] = useState(false)
  if (picking) {
    return (
      <Sheet title="Número do jogador" back={{ label: 'Baralho', onClick: () => setPicking(false) }} onClose={onClose}>
        <NumberPicker character={c} onDone={() => setPicking(false)} />
      </Sheet>
    )
  }

  const deck = modifierDeck(view.perks as DeckPerk[], c.perks)
  const taken = takenItems(c.equipped, c.items, slotLookup(gate), c.level)
  const minusOnes = itemViews(gate, taken).reduce((sum, i) => sum + (i.minusOne ?? 0), 0)
  const ignores = view.perks.some((perk, i) => (c.perks[i] ?? 0) > 0 && ignoresItemEffects(perk as PerkData))

  return (
    <Sheet title="Baralho de modificadores" onClose={onClose}>
      <div className="flex flex-wrap items-center gap-3">
        <NumberBadge number={c.playerNumber} />
        <p className="min-w-0 flex-1">
          <span className="block text-body font-bold">{c.playerNumber ? `Jogador ${c.playerNumber}` : 'Sem número'}</span>
          <span className="block text-support text-ink-soft">{cardsText(deck.total)}</span>
        </p>
        {!following && (
          <Button variant="secondary" onClick={() => setPicking(true)}>
            {c.playerNumber ? 'Trocar número' : 'Escolher número'}
          </Button>
        )}
      </div>

      <section aria-label="Cartas da classe">
        <h3 className="text-body font-bold">Da classe: {deck.addedCount}</h3>
        {deck.added.length === 0 ? (
          <p className="text-support text-ink-soft">Nenhuma ainda. Elas entram quando se marca uma vantagem adicional.</p>
        ) : (
          <ul>
            {deck.added.map((card) => {
              const detail = cardDetail(card as Parameters<typeof cardDetail>[0])
              return <DeckLine key={`${card.attackModifier.type} ${detail}`} type={card.attackModifier.type} detail={detail} count={card.count} />
            })}
          </ul>
        )}
      </section>

      <section aria-label="Cartas do baralho base">
        <h3 className="text-body font-bold">
          Do baralho base: {deck.baseCount} de {BASE_DECK_SIZE}
        </h3>
        <ul>
          {deck.base.map((card) => (
            <DeckLine
              key={card.type}
              type={card.type}
              count={card.count}
              detail={card.count === card.full ? '' : `${card.full === 1 ? 'era' : 'eram'} ${card.full}`}
              changed
            />
          ))}
        </ul>
      </section>

      {minusOnes > 0 && (
        <p className="text-support text-ink-soft">
          No cenário, os itens que {c.name} leva põem mais {minusOnes} {minusOnes === 1 ? 'carta' : 'cartas'} −1.
          {ignores && ' Com a vantagem de ignorar efeitos negativos de itens, combinem na mesa se elas entram.'}
        </p>
      )}
      <Button variant="secondary" onClick={onPerks}>
        Vantagens adicionais
      </Button>
    </Sheet>
  )
}

function DeckLine({ type, detail, count, changed = false }: { type: string; detail: string; count: number; changed?: boolean }) {
  return (
    <li className="flex min-h-12 items-center gap-3 border-b border-line py-1.5">
      <span className="w-16 shrink-0 font-display text-name font-bold">{modifierLabel(type)}</span>
      <span className={`min-w-0 flex-1 text-support ${changed ? 'font-bold text-accent' : ''}`}>{detail}</span>
      <span className="shrink-0 font-display text-name font-bold tabular-nums">×{count}</span>
    </li>
  )
}

/** Each active character of the campaign has its own number. Tapping the current one leaves it free. */
function NumberPicker({ character: c, onDone }: { character: CharacterRow; onDone: () => void }) {
  const others = useLiveQuery(async () => (await campaignCharacters(c.campaignId)).filter((o) => o.id !== c.id), [c.campaignId, c.id])
  if (!others) return null
  const ownerOf = (n: number) => {
    const owner = others.find((o) => o.playerNumber === n)
    return owner && owner.name
  }
  const used = PLAYER_NUMBERS.flatMap((n) => (ownerOf(n) ? [`${n} é de ${ownerOf(n)}`] : []))
  return (
    <>
      <h2 className="font-display text-name font-medium">Número do jogador</h2>
      <p className="text-support text-ink-soft">O número impresso nas cartas do baralho base que este personagem usa.</p>
      <div className="grid grid-cols-4 gap-2">
        {PLAYER_NUMBERS.map((n) => {
          const owner = ownerOf(n)
          const on = c.playerNumber === n
          return (
            <button
              key={n}
              type="button"
              aria-pressed={on}
              aria-label={`Jogador ${n}${owner ? `, usado por ${owner}` : ''}`}
              disabled={owner !== undefined}
              onClick={() => {
                void setPlayerNumber(c.id, on ? undefined : n)
                if (!on) onDone()
              }}
              className={`min-h-15 rounded-base border-2 font-display text-name font-bold disabled:opacity-40 ${on ? 'border-ink bg-ink text-on-accent' : 'border-outline text-ink'}`}
            >
              {n}
            </button>
          )
        })}
      </div>
      {used.length > 0 && <p className="text-support text-ink-soft">{used.join(', ')}.</p>}
      {c.playerNumber && <p className="text-support text-ink-soft">Toque no {c.playerNumber} para deixar o número livre.</p>}
    </>
  )
}
