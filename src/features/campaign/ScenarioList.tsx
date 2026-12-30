import { useState } from 'react'
import { useParams } from 'react-router'
import { addCampaignReveal, removeCampaignReveal } from '../../db/campaigns.ts'
import type { ScenarioSituation } from '../../rules/scenario-availability.ts'
import { useBack } from '../../ui/back.ts'
import { Button } from '../../ui/Button.tsx'
import { HoldToReveal } from '../../ui/HoldToReveal.tsx'
import { Notice } from '../../ui/Notice.tsx'
import { NumberPad } from '../../ui/NumberPad.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { useFollowing } from '../share/following.ts'
import { useCampaignScenarios } from './content.ts'
import { ORIGIN_BY_NUMBER, type ScenarioRow } from './scenarios.ts'

const GROUPS: { situation: ScenarioSituation; title: string }[] = [
  { situation: 'open', title: 'Para jogar' },
  { situation: 'won', title: 'Vencidos' },
  { situation: 'blocked', title: 'Bloqueados' },
]

type Asking = { step: 'number' } | { step: 'reveal'; id: string }

/** The campaign's scenarios by situation, and "Liberar cenário pelo número" with a hold to reveal. */
export function ScenarioList() {
  const { campaignId = '' } = useParams()
  const scenarios = useCampaignScenarios(campaignId)
  const following = useFollowing(campaignId)
  const back = useBack({ to: `/campanha/${campaignId}`, label: 'Voltar à campanha' })
  const [asking, setAsking] = useState<Asking>()
  const [notice, setNotice] = useState<{ text: string; undo?: string }>()

  if (!scenarios) return null
  const { gate, rows } = scenarios

  const pick = (n: number) => {
    const id = String(n)
    if (!gate.scenarioExists(id)) {
      setAsking(undefined)
      setNotice({ text: `Não há cenário ${id} no livro. Confira o número.` })
    } else if (!gate.scenario(id).locked) {
      setAsking(undefined)
      setNotice({ text: `O cenário ${id} já está na lista.` })
    } else setAsking({ step: 'reveal', id })
  }

  const reveal = async (id: string) => {
    setAsking(undefined)
    await addCampaignReveal(campaignId, { kind: 'scenario', id }, ORIGIN_BY_NUMBER)
    setNotice({ text: `Cenário ${id} liberado.`, undo: id })
  }

  return (
    <Screen title="Cenários" back={{ to: back.to, label: back.label }}>
      {notice && (
        <Notice
          text={notice.text}
          onUndo={
            notice.undo === undefined
              ? undefined
              : () => {
                  const id = notice.undo as string
                  setNotice({ text: `Registro do cenário ${id} desfeito.` })
                  void removeCampaignReveal(campaignId, { kind: 'scenario', id })
                }
          }
        />
      )}

      {GROUPS.map(({ situation, title }) => {
        const group = rows.filter((r) => r.situation === situation)
        if (group.length === 0) return null
        return (
          <section key={situation} aria-label={title} className="flex flex-col">
            <h2 className="pb-1 text-support font-bold text-ink-soft">
              {title} · {group.length}
            </h2>
            <ul className="border-t border-line">
              {group.map((row) => (
                <ScenarioLine key={row.id} row={row} />
              ))}
            </ul>
          </section>
        )
      })}

      {!following && (
        <div className="sticky bottom-(--nav-height) z-10 mt-auto border-t border-line bg-ground pt-3">
          <Button variant="secondary" className="w-full" onClick={() => setAsking({ step: 'number' })}>
            Liberar cenário pelo número
          </Button>
        </div>
      )}

      {asking?.step === 'number' && (
        <NumberPad title="Liberar cenário" maxDigits={3} confirmLabel={(n) => `Cenário ${n}`} onClose={() => setAsking(undefined)} onConfirm={pick} />
      )}
      {asking?.step === 'reveal' && (
        <Sheet title={`Cenário ${asking.id}`} onClose={() => setAsking(undefined)}>
          <p className="text-body">
            Use quando o livro, um evento ou um baú mandar liberar este cenário. Revelar mostra o nome, as regras e as salas.
          </p>
          <HoldToReveal
            label={`Segure para liberar o ${asking.id}`}
            question={`Liberar o cenário ${asking.id}?`}
            onReveal={() => void reveal(asking.id)}
          />
          <p className="text-center text-support text-ink-soft">Dá para desfazer o registro depois.</p>
        </Sheet>
      )}
    </Screen>
  )
}

function ScenarioLine({ row }: { row: ScenarioRow }) {
  const badge =
    row.situation === 'open'
      ? 'bg-accent text-on-accent'
      : row.situation === 'won'
        ? 'bg-ink text-on-accent'
        : 'border-2 border-outline text-ink-soft'
  return (
    <li className={`flex min-h-touch items-center gap-3 border-b border-line py-2 ${row.situation === 'blocked' ? 'text-ink-soft' : ''}`}>
      <span className={`flex size-11 shrink-0 items-center justify-center rounded-base font-display text-main font-bold ${badge}`}>{row.id}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-body font-bold break-words">{row.name}</span>
        <span className="block text-support text-ink-soft">{row.note}</span>
      </span>
    </li>
  )
}
