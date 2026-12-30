import { useState } from 'react'
import { Link } from 'react-router'
import type { Gate } from '../../reveal/index.ts'
import { Button } from '../../ui/Button.tsx'
import { buttonClasses } from '../../ui/buttonClasses.ts'
import { renderMarkup } from '../../ui/markup.ts'
import { Sheet } from '../../ui/Sheet.tsx'
import { usePress } from '../../ui/usePress.ts'

const SEE_HOLD_MS = 800

/**
 * Only the owner sees the personal quest: hold to see it. A tap (or the keyboard) asks first,
 * so nobody reads it by accident over a shoulder.
 */
export function PersonalQuestBlock({ gate, questId, owner, retireTo }: { gate: Gate; questId: string; owner: string; retireTo?: string | undefined }) {
  const [asking, setAsking] = useState(false)
  const [showing, setShowing] = useState(false)
  const press = usePress({ onPress: () => setAsking(true), onHold: () => setShowing(true), holdMs: SEE_HOLD_MS })
  const quest = gate.personalQuest(questId)

  return (
    <div className="rounded-base border-2 border-dashed border-outline">
      {asking ? (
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
