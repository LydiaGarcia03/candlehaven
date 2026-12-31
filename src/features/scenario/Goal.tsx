import { useState } from 'react'
import { setObjectiveNote } from '../../rules/combat.ts'
import { Button } from '../../ui/Button.tsx'
import { Panel } from '../../ui/Panel.tsx'
import { useCombat } from './combat-context.ts'

/**
 * What the table has to do to win: as the scenario book says, or as the table rewrote it for this fight.
 * An empty text, or the same as the book's, goes back to the book.
 */
export function Goal({ book }: { book: string | undefined }) {
  const { state, act, following } = useCombat()
  const [editing, setEditing] = useState(false)
  const changed = state.objectiveNote
  const text = changed || book

  const save = (typed: string) => {
    const next = typed.trim() === book ? '' : typed.trim()
    act('Objetivo', (s) => setObjectiveNote(s, next))
  }

  return (
    <Panel inset className="flex flex-col gap-1">
      <div className="-mt-2 flex min-h-touch items-center justify-between gap-3">
        <h3 className="text-strong font-bold">Objetivo</h3>
        {!following && !editing && (
          <Button variant="text" onClick={() => setEditing(true)}>
            {text ? 'Modificar' : 'Escrever'}
          </Button>
        )}
      </div>
      {editing ? (
        <form
          className="flex flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault()
            save(String(new FormData(event.currentTarget).get('goal') ?? ''))
            setEditing(false)
          }}
        >
          <textarea
            name="goal"
            defaultValue={text ?? ''}
            // Leaving the field already saves: closing the panel or the app loses nothing.
            onBlur={(event) => save(event.target.value)}
            rows={3}
            aria-label="Objetivo"
            className="rounded-base border-2 border-outline bg-sunken p-3 text-body text-ink"
          />
          <Button type="submit" variant="secondary">
            Pronto
          </Button>
        </form>
      ) : (
        <p className={`whitespace-pre-line text-body ${text ? '' : 'text-ink-soft'}`}>{text ?? 'Está no livro de cenários. O app ainda não tem o deste cenário.'}</p>
      )}
      {!editing && changed && book && (
        <>
          <p className="text-support text-ink-soft">Vocês mudaram. No livro: {book}.</p>
          {!following && (
            <Button variant="secondary" onClick={() => save('')}>
              Voltar ao do livro
            </Button>
          )}
        </>
      )}
    </Panel>
  )
}
