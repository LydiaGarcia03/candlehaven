import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type ReactNode } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { campaignCharacters } from '../../db/campaigns.ts'
import type { OpeningRecord } from '../../db/database.ts'
import { openNow, undoOpening } from '../../db/openings.ts'
import type { Gate } from '../../reveal/index.ts'
import type { Opening, OpeningTarget } from '../../rules/openings.ts'
import { useBack, type Back } from '../../ui/back.ts'
import { BackLink } from '../../ui/BackLink.tsx'
import { Button } from '../../ui/Button.tsx'
import { buttonClasses } from '../../ui/buttonClasses.ts'
import { ClassSymbol } from '../../ui/ClassSymbol.tsx'
import { HoldToReveal } from '../../ui/HoldToReveal.tsx'
import { HeroPanel, Panel } from '../../ui/Panel.tsx'
import { StickyFooter } from '../../ui/StickyFooter.tsx'
import { useFollowing } from '../share/following.ts'
import { classEvents, eventsLine, reasonLine, targetTitle } from './openings-text.ts'
import { useOpenings } from './useOpenings.ts'

/** One box, envelope or set of event cards: hold to open, then what is inside and what the table does by hand. */
export function OpeningScreen() {
  const { campaignId = '', openingId = '' } = useParams()
  const openings = useOpenings(campaignId)
  const following = useFollowing(campaignId)
  const list = `/campanha/${campaignId}/caixas`
  if (openings === null) return <Navigate to="/campanha" replace />
  if (!openings) return null
  const record = openings.done.find((o) => o.id === openingId)
  if (record) return <Opened key={openingId} record={record} gate={openings.gate} campaignId={campaignId} list={list} following={following} />
  const opening = openings.pending.find((o) => o.id === openingId)
  // Whatever cannot be opened yet says nothing, not even that it exists.
  if (!opening) return <Navigate to={list} replace />
  return <Closed opening={opening} campaignId={campaignId} list={list} following={following} />
}

function Frame({ list, footer, children }: { list: string; footer?: ReactNode; children: ReactNode }) {
  const back = useBack({ to: list, label: 'Voltar às caixas' })
  return (
    <div className="flex flex-1 flex-col">
      <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-4 px-screen pt-4 pb-6">
        <BackLink to={back.to} label={back.label} />
        {children}
      </div>
      {footer && <StickyFooter>{footer}</StickyFooter>}
    </div>
  )
}

/** The outside: the symbol of the box, or the envelope with its letter. */
function Picture({ target, small = false }: { target: OpeningTarget; small?: boolean }) {
  return (
    <div className={`mx-auto flex items-center justify-center bg-ink text-on-accent ${small ? 'size-24' : 'size-48'} ${target.kind === 'class' ? 'rounded-hero' : 'rounded-base border-4 border-outline'}`} aria-hidden="true">
      {target.kind === 'class' ? <ClassSymbol id={target.id} className="size-[70%]" /> : <span className="font-display text-reveal font-bold">{target.id}</span>}
    </div>
  )
}

function Closed({ opening, campaignId, list, following }: { opening: Opening; campaignId: string; list: string; following: boolean }) {
  const { target, already, events } = opening
  const open = () => void openNow(campaignId, opening)
  const byHand = !target || already
  return (
    <Frame
      list={list}
      footer={
        !following &&
        (byHand ? (
          <Button main onClick={open}>
            Já fizemos
          </Button>
        ) : (
          <HoldToReveal label={target.kind === 'class' ? 'Segure para abrir a caixa' : 'Segure para abrir o envelope'} question={`Abrir: ${targetTitle(target)}?`} onReveal={open} />
        ))
      }
    >
      {target && <Picture target={target} small={already} />}
      <div className="flex flex-col items-center gap-2 text-center">
        <h1 className="font-display text-title font-medium">{targetTitle(target)}</h1>
        <p className="text-body text-ink-soft">{reasonLine(opening.reason)}.</p>
      </div>
      {already ? (
        <AlreadyOpen campaignId={campaignId} back={{ to: `${list}/${opening.id}`, label: 'Voltar à caixa' }} />
      ) : target ? (
        <p className="text-center text-body">{target.kind === 'class' ? 'Dentro há uma nova classe.' : 'Peguem o envelope na caixa do jogo. O texto fica só no papel.'}</p>
      ) : (
        <ByHand lines={[eventsLine(events)]} />
      )}
      {following && <p className="text-center text-body">A mesa ainda não abriu.</p>}
    </Frame>
  )
}

function ByHand({ lines }: { lines: (string | undefined)[] }) {
  const shown = lines.filter((l) => l !== undefined)
  if (shown.length === 0) return null
  return (
    <Panel className="flex flex-col gap-1.5">
      <h2 className="text-strong font-bold">Na mesa</h2>
      {shown.map((line) => (
        <p key={line} className="text-body">
          {line}
        </p>
      ))}
    </Panel>
  )
}

/** Opened before for another reason (rulebook, p. 48): one random item design and one random side scenario. */
function AlreadyOpen({ campaignId, back }: { campaignId: string; back: Back }) {
  return (
    <>
      <ByHand lines={['Já estava aberto. No lugar, comprem 1 carta de projeto de item e 1 de cenário secundário, ao acaso.', 'Se um desses baralhos acabou, ele não dá nada.']} />
      <Numbers campaignId={campaignId} back={back} />
    </>
  )
}

/** The ways to type what came on paper. */
function Numbers({ campaignId, back }: { campaignId: string; back: Back }) {
  const following = useFollowing(campaignId)
  const first = useLiveQuery(async () => (await campaignCharacters(campaignId))[0]?.id, [campaignId])
  if (following) return null
  return (
    <div className="flex flex-col gap-2">
      {first && (
        <Link to={`/personagens/${first}/loja`} state={{ back }} className={buttonClasses({ variant: 'secondary' })}>
          Liberar item pelo número
        </Link>
      )}
      <Link to={`/campanha/${campaignId}/cenarios`} state={{ back }} className={buttonClasses({ variant: 'secondary' })}>
        Liberar cenário pelo número
      </Link>
    </div>
  )
}

function Opened({ record, gate, campaignId, list, following }: { record: OpeningRecord & { id: string }; gate: Gate; campaignId: string; list: string; following: boolean }) {
  const navigate = useNavigate()
  const [refused, setRefused] = useState(false)
  const { target, already, events } = record
  const back: Back = { to: `${list}/${record.id}`, label: 'Voltar à caixa' }
  const inside = target?.kind === 'class' && !already ? gate.class(target.id) : undefined
  return (
    <Frame
      list={list}
      footer={
        <Link to={`/campanha/${campaignId}`} className={buttonClasses({ main: true })}>
          Ir para a campanha
        </Link>
      }
    >
      {target && <Picture target={target} small />}
      {inside && !inside.locked ? (
        <>
          <HeroPanel className="flex flex-col gap-1">
            <p className="text-support font-bold">Nova classe</p>
            <h1 className="font-display text-title font-bold">{inside.content.label}</h1>
            <p className="text-body">Já aparece ao criar um personagem.</p>
          </HeroPanel>
          <ByHand lines={[eventsLine(classEvents(inside.content.unlockEvent))]} />
        </>
      ) : (
        <h1 className="text-center font-display text-title font-medium">{targetTitle(target)}</h1>
      )}
      {already && <AlreadyOpen campaignId={campaignId} back={back} />}
      {target?.kind === 'envelope' && !already && (
        <>
          <Panel>
            <p className="text-body">Aberto. Leiam o que ele traz e façam o que estiver escrito. O que tiver número entra por aqui:</p>
          </Panel>
          <Numbers campaignId={campaignId} back={back} />
        </>
      )}
      <ByHand lines={[eventsLine(events)]} />
      {refused && (
        <p role="status" className="text-support">
          Não dá para desfazer: já há personagem desta classe na campanha.
        </p>
      )}
      {!following && (
        <Button variant="text" className="self-start" onClick={() => void undoOpening(campaignId, record.id).then((undone) => (undone ? navigate(list, { replace: true }) : setRefused(true)))}>
          Desfazer: ainda não abrimos
        </Button>
      )}
    </Frame>
  )
}
