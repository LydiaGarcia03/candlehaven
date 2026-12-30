import { useState } from 'react'
import { updateCharacter } from '../../db/campaigns.ts'
import type { CharacterRow } from '../../db/database.ts'
import type { ClassView } from '../../reveal/index.ts'
import { checkmarksToNextPerk, minCheckmarks, perksEarned, perksFromCheckmarks, CHECKMARKS_PER_PERK, MAX_CHECKMARK_PERKS } from '../../rules/campaign.ts'
import { markedPerks, tapPerkBox } from '../../rules/character.ts'
import { Button } from '../../ui/Button.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { useFollowing } from '../share/following.ts'
import { Stepper } from '../scenario/Stepper.tsx'
import { deckChangeText, perkText, type PerkData } from './perk-text.ts'

/** Battle goal checkmarks and the perk boxes, each tap saved. After a tap, says which cards to move in the deck on the table. */
export function PerksSheet({ character: c, view, onDeck, onClose }: { character: CharacterRow; view: ClassView; onDeck: () => void; onClose: () => void }) {
  const following = useFollowing(c.campaignId)
  const [change, setChange] = useState<string>()
  const fromLevel = c.level - 1
  const fromMarks = perksFromCheckmarks(c.checkmarks)
  const earned = perksEarned(c.level, c.checkmarks, c.retiredBefore)
  const marked = markedPerks(c.perks)
  const missing = checkmarksToNextPerk(c.checkmarks)
  const resolve = (key: string) => view.perkLabels[key]

  return (
    <Sheet title="Vantagens adicionais" onClose={onClose}>
      {following ? (
        <p className="text-body font-bold">Marcas de objetivo: {c.checkmarks}</p>
      ) : <div className="flex flex-col gap-1 rounded-base bg-ground p-3">
        <Stepper
          label="Marcas de objetivo"
          value={c.checkmarks}
          min={minCheckmarks(c.checkmarks)}
          max={CHECKMARKS_PER_PERK * MAX_CHECKMARK_PERKS}
          onChange={(checkmarks) => void updateCharacter(c.id, () => ({ checkmarks }))}
          note={missing === undefined ? 'As marcas já deram as 6 vantagens.' : `A cada ${CHECKMARKS_PER_PERK}, uma vantagem. Faltam ${missing}.`}
        />
      </div>}
      <p className="text-support text-ink-soft" role="status">
        Marcadas {marked} de {earned}: {fromLevel} pelo nível, {fromMarks} pelas marcas{c.retiredBefore ? `, ${c.retiredBefore} por aposentadoria` : ''}.
      </p>
      {change && (
        <div role="status" className="sticky top-0 z-10 rounded-base bg-ink px-4 py-3 text-on-accent">
          <p className="text-body font-bold">No baralho da mesa</p>
          <p className="text-support">{change}</p>
        </div>
      )}
      <ul className="border-t border-line">
        {view.perks.map((perk, index) => {
          const done = c.perks[index] ?? 0
          const text = perkText(perk as PerkData, resolve)
          return (
            <li key={index} className="flex items-center gap-3 border-b border-line py-2">
              <span className="flex w-24 shrink-0 gap-1">
                {Array.from({ length: perk.count }, (_, box) => {
                  const on = box < done
                  const blocked = !on && marked >= earned
                  if (following) {
                    return (
                      <span key={box} role="img" aria-label={on ? 'Marcada' : 'Não marcada'} className={`flex size-11 items-center justify-center rounded-base border-2 font-bold ${on ? 'border-accent bg-accent text-on-accent' : 'border-outline'}`}>
                        {on ? '✓' : ''}
                      </span>
                    )
                  }
                  return (
                    <button
                      key={box}
                      type="button"
                      aria-pressed={on}
                      aria-label={`${on ? 'Desmarcar' : 'Marcar'}: ${text}${perk.count > 1 ? `, caixa ${box + 1}` : ''}`}
                      disabled={blocked}
                      onClick={() => {
                        const boxes = (tapPerkBox(c.perks, index, box, perk.count, earned)[index] ?? 0) - done
                        setChange(deckChangeText(perk as PerkData, boxes, c.playerNumber))
                        void updateCharacter(c.id, (row) => ({ perks: [...tapPerkBox(row.perks, index, box, perk.count, earned)] }))
                      }}
                      className={`flex size-11 items-center justify-center rounded-base border-2 font-bold disabled:opacity-40 ${
                        on ? 'border-accent bg-accent text-on-accent' : 'border-outline text-ink'
                      }`}
                    >
                      {on ? '✓' : ''}
                    </button>
                  )
                })}
              </span>
              <span className="min-w-0 flex-1 text-support">{text}</span>
            </li>
          )
        })}
      </ul>
      {!following && marked >= earned && marked < view.perks.reduce((s, p) => s + p.count, 0) && (
        <p className="text-support text-ink-soft">Para marcar outra, suba de nível ou junte marcas de objetivo.</p>
      )}
      <Button variant="secondary" onClick={onDeck}>
        Ver o baralho
      </Button>
    </Sheet>
  )
}
