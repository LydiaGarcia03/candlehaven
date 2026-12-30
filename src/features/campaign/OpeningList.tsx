import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { boxOpening, openNow } from '../../db/openings.ts'
import type { OpeningTarget } from '../../rules/openings.ts'
import { Button } from '../../ui/Button.tsx'
import { ClassSymbol } from '../../ui/ClassSymbol.tsx'
import { HoldToReveal } from '../../ui/HoldToReveal.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { useFollowing } from '../share/following.ts'
import { boxName, reasonLine, targetTitle } from './openings-text.ts'
import { useOpenings } from './useOpenings.ts'

/** "Caixas e envelopes": only those that can be opened now, and those already opened. */
export function OpeningList() {
  const { campaignId = '' } = useParams()
  const navigate = useNavigate()
  const openings = useOpenings(campaignId)
  const following = useFollowing(campaignId)
  const [asking, setAsking] = useState<'box' | { id: string }>()
  const home = `/campanha/${campaignId}`
  if (openings === null) return <Navigate to={home} replace />
  if (!openings) return null
  const { gate, pending, done } = openings
  const closed = gate.listClasses().filter((c) => c.locked)

  const doneLine = ({ target, already }: { target?: OpeningTarget; already: boolean }) => {
    if (already) return 'Já estava aberto'
    if (target?.kind !== 'class') return target ? 'Aberto' : 'Nos baralhos'
    const opened = gate.class(target.id)
    return opened.locked ? 'Aberta' : opened.content.label
  }

  return (
    <Screen title="Caixas e envelopes" back={{ to: home, label: 'Voltar à campanha' }}>
      {pending.length === 0 && <p className="text-body">Nada para abrir agora. Quando algo puder ser aberto, aparece aqui.</p>}
      {pending.length > 0 && (
        <section aria-label="Para abrir" className="rounded-base bg-surface px-4 pt-3 pb-1">
          <h2 className="font-display text-name font-bold">Para abrir</h2>
          <ul className="divide-y divide-line">
            {pending.map((o) => (
              <li key={o.id}>
                <Row to={`${home}/caixas/${o.id}`} target={o.target} line={reasonLine(o.reason)} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {done.length > 0 && (
        <section aria-label="Já abertos" className="rounded-base bg-surface px-4 pt-3 pb-1">
          <h2 className="font-display text-name font-bold">Já abertos</h2>
          <ul className="divide-y divide-line">
            {done.map((o) => (
              <li key={o.id}>
                <Row to={`${home}/caixas/${o.id}`} target={o.target} line={doneLine(o)} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {!following && closed.length > 0 && (
        <div className="mt-auto pt-2">
          <Button variant="secondary" className="w-full" onClick={() => setAsking('box')}>
            Abrimos outra caixa
          </Button>
        </div>
      )}

      {asking === 'box' && (
        <Sheet title="Qual símbolo?" onClose={() => setAsking(undefined)}>
          <p className="text-body">O símbolo está na caixa fechada. Só abram quando o jogo mandar.</p>
          <div className="grid grid-cols-3 gap-2">
            {closed.map((c) => (
              <button key={c.id} type="button" onClick={() => setAsking({ id: c.id })} className="flex flex-col items-center gap-1 rounded-base bg-ground px-1 py-3 text-ink">
                <ClassSymbol id={c.id} />
                <span className="text-center text-support">{boxName(c.id)}</span>
              </button>
            ))}
          </div>
        </Sheet>
      )}
      {typeof asking === 'object' && (
        <Sheet title={`Caixa: ${boxName(asking.id)}`} onClose={() => setAsking(undefined)}>
          <ClassSymbol id={asking.id} className="mx-auto size-28" />
          <HoldToReveal
            label="Segure para abrir a caixa"
            question={`Abrir a caixa ${boxName(asking.id)}?`}
            onReveal={() => {
              const opening = boxOpening(asking.id)
              void openNow(campaignId, opening).then(() => navigate(`${home}/caixas/${opening.id}`))
            }}
          />
          <p className="text-center text-support text-ink-soft">Mostra a classe que está dentro.</p>
        </Sheet>
      )}
    </Screen>
  )
}

function Row({ to, target, line }: { to: string; target: OpeningTarget | undefined; line: string }) {
  return (
    <Link to={to} className="flex min-h-hp-button items-center gap-3 py-2 text-ink">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-base bg-ink font-display text-main font-bold text-on-accent" aria-hidden="true">
        {target?.kind === 'class' ? <ClassSymbol id={target.id} className="size-8" /> : (target?.id ?? '+')}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-body font-bold">{targetTitle(target)}</span>
        <span className="block text-support text-ink-soft">{line}</span>
      </span>
    </Link>
  )
}
