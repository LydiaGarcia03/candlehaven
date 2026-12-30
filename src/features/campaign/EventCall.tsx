import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import type { EventPlayRow } from '../../db/database.ts'
import { splitOption } from '../../db/events.ts'
import type { Gate } from '../../reveal/index.ts'
import type { Back } from '../../ui/back.ts'
import { Button } from '../../ui/Button.tsx'
import { buttonClasses } from '../../ui/buttonClasses.ts'
import { HeroPanel } from '../../ui/Panel.tsx'
import { eventIdOf, eventTitle } from './event-text.ts'
import { LinkBlock } from './LinkBlock.tsx'
import { ReadCard } from './ReadCard.tsx'

/** The event of this moment: in the highlight until it is read and applied, then a line with its number. */
export function EventCall({ campaignId, type, play, gate, back, following = false, children }: { campaignId: string; type: 'city' | 'road'; play: EventPlayRow | undefined; gate: Gate; back: Back; following?: boolean; children?: ReactNode }) {
  const [asking, setAsking] = useState(false)
  const [notice, setNotice] = useState<string>()
  if (play) {
    const { eventId, option } = splitOption(play.contentId)
    const { title, number } = eventTitle(eventId)
    const to = `/campanha/${campaignId}/eventos/${eventId}`
    if (play.applied) return <LinkBlock to={to} back={back} title={`${title} ${number}`} line={`Resolvido, opção ${option}`} candle="strong" />
    return (
      <HeroPanel className="flex flex-col gap-3">
        <div>
          <h2 className="font-display text-hero-name font-bold">
            {title} {number}
          </h2>
          <p className="text-body">Falta aplicar à campanha.</p>
        </div>
        <Link to={to} state={{ back }} className={buttonClasses({ tone: 'ground' })}>
          {following ? 'Ver o evento' : 'Continuar o evento'}
        </Link>
      </HeroPanel>
    )
  }
  return (
    <HeroPanel className="flex flex-col gap-3">
      <div>
        <h2 className="font-display text-hero-name font-bold">{eventTitle(eventIdOf(type, 0)).title}</h2>
        <p className="text-body">{following ? 'A mesa ainda não leu o evento.' : type === 'city' ? 'Comprem uma carta, uma vez por visita.' : 'Comprem uma carta antes de viajar.'}</p>
      </div>
      {!following && (
        <Button
          tone="ground"
          onClick={() => {
            setNotice(undefined)
            setAsking(true)
          }}
        >
          Digitar o número da carta
        </Button>
      )}
      {notice && (
        <p className="text-support font-bold" role="status">
          {notice}
        </p>
      )}
      {children}
      {asking && (
        <ReadCard
          campaignId={campaignId}
          type={type}
          gate={gate}
          back={back}
          onClose={(problem) => {
            setAsking(false)
            setNotice(problem)
          }}
        />
      )}
    </HeroPanel>
  )
}
