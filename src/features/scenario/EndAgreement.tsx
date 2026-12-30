import { useEffect, useRef, useState } from 'react'
import { Button } from '../../ui/Button.tsx'
import { joinNames } from '../campaign/event-text.ts'
import { useCombat } from './combat-context.ts'
import { OUTCOME_WORD, useEndAgreement } from './useEndAgreement.ts'

/** "Concordar em encerrar 1/3", on every phone once someone who plays along asked to end the fight. */
export function EndAgreement() {
  const { following } = useCombat()
  const { agreement, members, uid, role, live, error, agree, withdraw, end } = useEndAgreement()
  const [busy, setBusy] = useState(false)
  const count = agreement?.agreed.length ?? 0
  const all = agreement !== undefined && agreement.missing.length === 0
  const outcome = agreement?.outcome

  // Only someone agreeing ends the fight by itself. When all that is left is someone leaving, it takes a tap.
  const last = useRef<number>(undefined)
  const finish = useRef(end)
  useEffect(() => {
    finish.current = end
  })
  const ready = members !== undefined
  useEffect(() => {
    if (!ready) return
    const more = last.current !== undefined && count > last.current
    last.current = count
    if (more && all && outcome && !following) finish.current(outcome)
  }, [ready, count, all, outcome, following])

  if (!agreement) return null
  const mine = agreement.agreed.some((m) => m.uid === uid)
  const asker = members?.find((m) => m.uid === agreement.by)?.name
  const names = joinNames(agreement.missing.map((m) => m.name))
  const word = OUTCOME_WORD[agreement.outcome]
  const tap = () => {
    setBusy(true)
    void (mine ? withdraw() : agree()).finally(() => setBusy(false))
  }

  return (
    <div className="flex flex-col gap-1">
      <p className="sr-only" role="status">
        Encerrar com {word}: {count} de {count + agreement.missing.length}
      </p>
      {all ? (
        following ? (
          <p className="text-support">Todos concordaram. Falta alguém que joga abrir o combate para encerrar.</p>
        ) : (
          <Button variant="secondary" onClick={() => end(agreement.outcome)}>
            Todos aqui concordaram: encerrar com {word}
          </Button>
        )
      ) : (
        <button
          type="button"
          aria-pressed={mine}
          disabled={busy || !live}
          onClick={tap}
          className={`flex min-h-hp-button w-full items-center gap-3 rounded-base border-2 border-ink px-4 py-1.5 text-left disabled:opacity-60 ${mine ? 'bg-ink text-on-accent' : 'text-ink'}`}
        >
          <span className="min-w-0 flex-1">
            <span className="block text-strong font-bold">{mine ? 'Você concordou em encerrar' : 'Concordar em encerrar'}</span>
            <span className="block text-support break-words">
              {!live ? 'Sem conexão agora' : mine ? `Falta${agreement.missing.length > 1 ? 'm' : ''} ${names}` : `Com ${word}${asker ? `, pedido por ${asker}` : ''}`}
            </span>
          </span>
          <span className="shrink-0 font-display text-name font-bold tabular-nums">
            {count}/{count + agreement.missing.length}
          </span>
        </button>
      )}
      {error && (
        <p role="alert" className="text-support font-bold">
          {error}
        </p>
      )}
      {role === 'owner' && !all && (
        <Button variant="text" onClick={() => end(agreement.outcome)}>
          Encerrar agora, sem esperar
        </Button>
      )}
    </div>
  )
}
