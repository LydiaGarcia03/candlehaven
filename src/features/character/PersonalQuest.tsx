import { useState } from 'react'
import { Link } from 'react-router'
import type { Gate } from '../../reveal/index.ts'
import { Button } from '../../ui/Button.tsx'
import { buttonClasses } from '../../ui/buttonClasses.ts'
import { EyeIcon } from '../../ui/icons.tsx'
import { renderMarkup } from '../../ui/markup.ts'
import { NumberPad } from '../../ui/NumberPad.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { usePress } from '../../ui/usePress.ts'

const SEE_HOLD_MS = 800

/** The number of the card kept. It only checks that the card exists: its text is for the owner, on the sheet. */
export function QuestNumber({ gate, questId, onQuest }: { gate: Gate; questId?: string | undefined; onQuest: (questId: string) => void }) {
  const [asking, setAsking] = useState(false)
  const [error, setError] = useState<string>()
  return (
    <>
      <p className="text-body">Comprem 2 cartas de missão pessoal. Fique com 1, devolva a outra e digite o número da que ficou.</p>
      <Button variant="secondary" onClick={() => setAsking(true)}>
        {questId ? `Carta ${questId}` : 'Digitar o número da carta'}
      </Button>
      {error && (
        <p className="text-support" role="status">
          {error}
        </p>
      )}
      {asking && (
        <NumberPad
          title="Carta de missão pessoal"
          maxDigits={3}
          confirmLabel={(n) => `Carta ${n}`}
          onClose={() => setAsking(false)}
          onConfirm={(n) => {
            setAsking(false)
            const id = String(n)
            if (gate.personalQuest(id).locked) {
              setError(`Não há carta de missão pessoal ${id}. Confira o número no canto da carta.`)
            } else {
              setError(undefined)
              onQuest(id)
            }
          }}
        />
      )}
    </>
  )
}

/** Who came with the group, or found the deck empty, has no quest yet: it can be recorded at any time. */
export function MissingQuestBlock({ gate, onQuest }: { gate: Gate; onQuest: (questId: string) => void }) {
  return (
    <section className="flex flex-col gap-3 rounded-base border-2 border-dashed border-outline p-4">
      <h2 className="font-display text-name font-bold">Missão pessoal</h2>
      <QuestNumber gate={gate} onQuest={onQuest} />
      <p className="text-support text-ink-soft">Sem missão pessoal, o personagem não se aposenta.</p>
    </section>
  )
}

/**
 * Only the owner sees the personal quest: hold to see it. A tap (or the keyboard) asks first,
 * so nobody reads it by accident over a shoulder. On the device of its owner (`mine`), one tap shows it.
 */
export function PersonalQuestBlock({ gate, questId, owner, mine, retireTo }: { gate: Gate; questId: string; owner: string; mine: boolean; retireTo?: string | undefined }) {
  const [asking, setAsking] = useState(false)
  const [showing, setShowing] = useState(false)
  const press = usePress({ onPress: () => setAsking(true), onHold: () => setShowing(true), holdMs: SEE_HOLD_MS })
  const quest = gate.personalQuest(questId)

  return (
    <div className="rounded-base border-2 border-dashed border-outline">
      {mine ? (
        <button type="button" aria-haspopup="dialog" onClick={() => setShowing(true)} className="flex w-full items-center gap-3 p-4 text-left text-ink">
          <span className="min-w-0 flex-1">
            <span className="block font-display text-name font-bold">Sua missão pessoal</span>
            <span className="block text-support text-ink-soft">Toque para ver</span>
          </span>
          <span className="shrink-0 text-accent">
            <EyeIcon />
          </span>
        </button>
      ) : asking ? (
        <div role="group" aria-label="Ver a missão pessoal?" className="flex flex-col gap-2 p-4">
          <p className="text-body">Ver a missão pessoal de {owner}? Só a pessoa que joga com este personagem deve ler.</p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={() => setAsking(false)}>
              Cancelar
            </Button>
            <Button
              tone="ink"
              onClick={() => {
                setAsking(false)
                setShowing(true)
              }}
            >
              Ver
            </Button>
          </div>
        </div>
      ) : (
        <button type="button" {...press} className="no-callout flex w-full flex-col p-4 text-left text-ink">
          <span className="font-display text-name font-bold">Missão pessoal</span>
          <span className="text-support text-ink-soft">Segure para ver, sem ninguém espiando.</span>
        </button>
      )}
      {showing && (
        <Sheet title={`Missão pessoal · carta ${questId}`} onClose={() => setShowing(false)}>
          {quest.locked ? (
            <p className="text-body">Não há carta de missão pessoal {questId} nos dados.</p>
          ) : (
            <>
              <h3 className="font-display text-name font-bold">{renderMarkup(quest.content.name)}</h3>
              <ul className="flex flex-col gap-2">
                {quest.content.requirements.map((r, i) => (
                  <li key={i} className="text-body">
                    {renderMarkup(r.text)}
                    {r.counter > 1 ? ` (${r.counter})` : ''}
                  </li>
                ))}
              </ul>
              <p className="text-support text-ink-soft">O que ela libera aparece quando for cumprida.</p>
              {retireTo && (
                <Link to={retireTo} className={buttonClasses({ variant: 'secondary' })}>
                  Missão cumprida: aposentar
                </Link>
              )}
            </>
          )}
        </Sheet>
      )}
    </div>
  )
}
