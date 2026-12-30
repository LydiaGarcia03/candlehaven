import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { campaignEvents, splitOption } from '../../db/events.ts'
import { Button } from '../../ui/Button.tsx'
import { NumberPad } from '../../ui/NumberPad.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { useFollowing } from '../share/following.ts'
import { useCampaignGate } from './content.ts'
import { EVENT_TYPES, eventIdOf, eventSituation, eventTitle, type EventSituation } from './event-text.ts'

const GROUPS: { situation: EventSituation; title: string }[] = [
  { situation: 'toApply', title: 'Falta aplicar' },
  { situation: 'waiting', title: 'Vale no próximo cenário' },
  { situation: 'done', title: 'Já resolvidos' },
]

/** Events: type the number of the card bought at the table, and the ones already read, only by number and option. */
export function EventList() {
  const { campaignId = '' } = useParams()
  const navigate = useNavigate()
  const gate = useCampaignGate(campaignId)
  const plays = useLiveQuery(() => campaignEvents(campaignId), [campaignId])
  const following = useFollowing(campaignId)
  const [asking, setAsking] = useState<(typeof EVENT_TYPES)[number]>()
  const [notice, setNotice] = useState<string>()
  if (!gate || !plays) return null

  const open = (type: string, n: number) => {
    const id = eventIdOf(type, n)
    setAsking(undefined)
    if (gate.event(id).locked) setNotice(`Não há ${eventTitle(id).title.toLowerCase()} ${n}. Confira o número.`)
    else void navigate(`/campanha/${campaignId}/eventos/${id}`)
  }

  return (
    <Screen title="Eventos" subtitle="Da cidade e da estrada" back={{ to: `/campanha/${campaignId}`, label: 'Voltar à campanha' }}>
      {!following && (
        <section aria-label="Ler uma carta" className="flex flex-col gap-2">
          <p className="text-body">Comprem a carta do baralho e digitem o número.</p>
          <div className="grid grid-cols-2 gap-2">
            {EVENT_TYPES.map((t) => (
              <Button
                key={t.type}
                tone="ink"
                className="py-2"
                onClick={() => {
                  setNotice(undefined)
                  setAsking(t)
                }}
              >
                {t.title}
              </Button>
            ))}
          </div>
          {notice && (
            <p className="text-support text-ink-soft" role="status">
              {notice}
            </p>
          )}
        </section>
      )}
      {plays.length === 0 && <p className="text-body text-ink-soft">Nenhum evento lido nesta campanha.</p>}
      {GROUPS.map(({ situation, title }) => {
        const group = plays.filter((p) => eventSituation(p) === situation)
        if (group.length === 0) return null
        return (
          <section key={situation} aria-label={title} className="rounded-base bg-surface px-4 pt-3 pb-1">
            <h2 className="font-display text-name font-bold">{title}</h2>
            <ul className="divide-y divide-line">
              {group.map((play) => {
                const { eventId, option } = splitOption(play.contentId)
                const card = eventTitle(eventId)
                return (
                  <li key={play.contentId}>
                    <Link to={`/campanha/${campaignId}/eventos/${eventId}`} className="flex min-h-hp-button items-center gap-3 py-2 text-ink">
                      <span className="min-w-0 flex-1 text-body font-bold">
                        {card.title} {card.number}
                      </span>
                      <span className="shrink-0 text-support text-ink-soft">Opção {option}</span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
      {asking && (
        <NumberPad key={asking.type} title={asking.title} confirmLabel={(n) => `Ler a carta ${n}`} onClose={() => setAsking(undefined)} onConfirm={(n) => open(asking.type, n)} />
      )}
    </Screen>
  )
}
