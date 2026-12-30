import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type ReactNode } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { campaignCharacters } from '../../db/campaigns.ts'
import type { CharacterRow, EventApplied, EventPlayRow } from '../../db/database.ts'
import { applyEvent, campaignEvents, chooseEvent, forgetEvent, readOtherOption, revealEvent, splitOption, undoEvent } from '../../db/events.ts'
import type { EventOutcomeView, EventView, Gate } from '../../reveal/index.ts'
import { prosperityLevel, sellPrice } from '../../rules/campaign.ts'
import { hasNext, NO_EVENT_CHOICES, NO_ONE, resolveEvent, type EventChoices, type EventMember, type EventResult, type Split } from '../../rules/events.ts'
import { lootOutcome } from '../../rules/items.ts'
import { entityId } from '../../sync/wire.ts'
import { useBack, type Back } from '../../ui/back.ts'
import { BackLink } from '../../ui/BackLink.tsx'
import { Button } from '../../ui/Button.tsx'
import { buttonClasses } from '../../ui/buttonClasses.ts'
import { Chip } from '../../ui/Chip.tsx'
import { HoldToReveal } from '../../ui/HoldToReveal.tsx'
import { renderMarkup } from '../../ui/markup.ts'
import { Panel } from '../../ui/Panel.tsx'
import { Segmented } from '../../ui/Segmented.tsx'
import { StickyFooter } from '../../ui/StickyFooter.tsx'
import { itemName } from '../scenario/ending-content.ts'
import { Stepper } from '../scenario/Stepper.tsx'
import { useFollowing } from '../share/following.ts'
import { useOnce } from '../share/useOnce.ts'
import { characterChanges } from './changes.ts'
import { conditionText, effectLine, eventTitle, nextLines, tableLines } from './event-text.ts'
import { supplyItem, useShop, type Shop } from './shop.ts'

/**
 * One event card, like the one on the table: the front with its two options, then, after holding, only the result of the
 * option chosen, what it changes and what the table still decides. Applied, it says what changed.
 */
export function EventScreen() {
  const { campaignId = '', eventId = '' } = useParams()
  const shop = useShop(campaignId)
  const party = useLiveQuery(() => campaignCharacters(campaignId), [campaignId])
  const plays = useLiveQuery(() => campaignEvents(campaignId), [campaignId])
  const following = useFollowing(campaignId)
  const [again, setAgain] = useState(false)
  const list = `/campanha/${campaignId}/eventos`
  const back = useBack({ to: list, label: 'Voltar aos eventos' })
  if (!shop || !party || !plays) return null

  const card = shop.gate.event(eventId)
  const play = plays.find((p) => splitOption(p.contentId).eventId === eventId)
  if (card.locked || (following && !play)) return <Navigate to={list} replace />
  const event = card.content

  if (!play || again) {
    return (
      <Front
        event={event}
        party={party}
        back={back}
        onReveal={(option, away) => {
          setAgain(false)
          // The options are at the end of a long card: the result reads from the top.
          document.documentElement.scrollTop = 0
          void revealEvent(campaignId, `${eventId}-${option}`, away)
        }}
      />
    )
  }
  const chosen = event.options.find((o) => o.label === splitOption(play.contentId).option)
  // The record and its content arrive one right after the other.
  if (!chosen || chosen.outcome.locked) return null
  const props = { event, play, outcomes: chosen.outcome.content, shop, party, campaignId, following, back }
  return play.applied ? <Applied {...props} applied={play.applied} onAgain={() => setAgain(true)} /> : <Result {...props} />
}

function Frame({ back, footer, children }: { back: Back; footer?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col">
      <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-3 px-screen pt-4 pb-6">
        <BackLink to={back.to} label={back.label} />
        {children}
      </div>
      {footer && <StickyFooter>{footer}</StickyFooter>}
    </div>
  )
}

/** The card itself, in wax. */
function Card({ eventId, heading, children }: { eventId: string; heading?: string; children: ReactNode }) {
  const { title, number } = eventTitle(eventId)
  return (
    <section className="flex flex-col gap-3 rounded-hero bg-ink p-4 text-on-accent">
      <h1 className="flex items-baseline justify-between gap-3 font-display text-name font-bold">
        <span className="min-w-0">{heading ?? title}</span>
        <span className="shrink-0 text-hp tabular-nums" aria-label={heading ? `${title} ${number}` : number}>
          {number}
        </span>
      </h1>
      {children}
    </section>
  )
}

/** A text of the card, keeping its line breaks. */
function Story({ text, className = '' }: { text: string; className?: string }) {
  return text
    .split(/<br\s*\/?>/)
    .filter((part) => part.trim())
    .map((part, i) => (
      <p key={i} className={`text-body ${className}`}>
        {renderMarkup(part)}
      </p>
    ))
}

function Front({ event, party, back, onReveal }: { event: EventView; party: CharacterRow[]; back: Back; onReveal: (option: string, away: Record<string, boolean>) => void }) {
  const [option, setOption] = useState<string>()
  const [away, setAway] = useState<Record<string, boolean>>({})
  const here = party.filter((c) => !away[c.id]).length
  return (
    <Frame
      back={back}
      footer={
        option && here > 0 ? (
          <HoldToReveal label={`Segure para revelar a opção ${option}`} question={`Revelar o resultado da opção ${option}?`} onReveal={() => onReveal(option, away)} />
        ) : (
          <Button main disabled>
            {here === 0 ? 'Falta dizer quem está no grupo' : 'Escolham uma opção'}
          </Button>
        )
      }
    >
      <Card eventId={event.id}>
        <Story text={event.narrative} />
        <div role="group" aria-label="Opções" className="flex flex-col gap-2">
          {event.options.map((o) => {
            const on = o.label === option
            return (
              <button
                key={o.label}
                type="button"
                aria-pressed={on}
                onClick={() => setOption(o.label)}
                className={`flex min-h-touch items-start gap-3 rounded-base border-2 border-on-accent px-3 py-2 text-left ${on ? 'bg-ground text-ink' : ''}`}
              >
                <span className="font-display text-name font-bold">{o.label}</span>
                <span className="min-w-0 flex-1 text-body">{renderMarkup(o.narrative.replace(/<br\s*\/?>/g, ' '))}</span>
              </button>
            )
          })}
        </div>
      </Card>
      <p className="text-support text-ink-soft">Combinem antes: depois de revelar, a escolha não muda.</p>
      {party.length === 0 ? (
        <Link to="/personagens/novo" className={buttonClasses({ variant: 'secondary' })}>
          Criar o primeiro personagem
        </Link>
      ) : (
        party.length > 1 && (
          <Panel className="flex flex-col gap-2">
            <h2 className="text-strong font-bold">Quem está no grupo agora</h2>
            <div className="flex flex-wrap gap-2">
              {party.map((c) => (
                <Chip key={c.id} on={!away[c.id]} aria-pressed={!away[c.id]} onClick={() => setAway((was) => ({ ...was, [c.id]: !was[c.id] }))}>
                  {c.name}
                </Chip>
              ))}
            </div>
          </Panel>
        )
      )}
    </Frame>
  )
}

interface PlayProps {
  event: EventView
  play: EventPlayRow
  outcomes: EventOutcomeView[]
  shop: Shop
  party: CharacterRow[]
  campaignId: string
  following: boolean
  back: Back
}

const member = (c: CharacterRow): EventMember => ({ id: c.id, classId: c.classId, gold: c.gold, checkmarks: c.checkmarks, items: c.items })

function Result({ event, play, outcomes, shop, party, campaignId, following, back }: PlayProps) {
  const navigate = useNavigate()
  const once = useOnce(campaignId)
  const choices = play.choices ?? NO_EVENT_CHOICES
  const here = party.filter((c) => !choices.away[c.id])
  const members = here.map(member)
  const { reputation } = shop.campaign
  const { contentId } = play

  const first = resolveEvent([outcomes], members, reputation, choices)
  const sentTo = event.options.find((o) => o.label === first.reads && o.label !== splitOption(contentId).option)
  const other = sentTo && !sentTo.outcome.locked ? sentTo.outcome.content : undefined
  const readings = other ? [outcomes, other] : [outcomes]
  const result = other ? resolveEvent(readings, members, reputation, choices) : first
  const views = readings.flat()
  const unread = sentTo !== undefined && other === undefined
  const lines = [...new Set(result.effects.flatMap((f) => effectLine(f, views) ?? []))]
  const waits = nextLines(result.plan.next)
  const nothing = lines.length === 0 && waits.length === 0
  const change = (next: (c: EventChoices) => Partial<EventChoices>) => void chooseEvent(campaignId, contentId, next)

  let action = nothing ? 'Concluir o evento' : 'Aplicar à campanha'
  if (unread) action = `Falta ler a opção ${sentTo.label}`
  else if (result.missing > 0) action = `Falta${result.missing > 1 ? 'm' : ''} ${result.missing} ${result.missing > 1 ? 'escolhas' : 'escolha'}`

  return (
    <Frame
      back={back}
      footer={
        !following && (
          <>
            {once.error && (
              <p role="alert" className="text-body font-bold">
                {once.error}
              </p>
            )}
            <Button
              main
              disabled={unread || result.missing > 0 || once.busy || here.length === 0}
              onClick={() => void once.run(entityId.reveal(play.syncId), 'apply', () => applyEvent(campaignId, contentId, result.plan, views.flatMap((v) => v.items).map(supplyItem)))}
            >
              {action}
            </Button>
          </>
        )
      }
    >
      <ChosenCard event={event} play={play} readings={readings} applied={result.plan.outcomes} gate={shop.gate} party={members} />
      {unread && !following && (
        <Panel className="flex flex-col gap-3">
          <p className="text-body">O resultado manda ler também a opção {sentTo.label}.</p>
          <HoldToReveal label={`Segure para ler a opção ${sentTo.label}`} question={`Ler o resultado da opção ${sentTo.label}?`} onReveal={() => void readOtherOption(campaignId, contentId, sentTo.label)} />
        </Panel>
      )}
      {!unread && (
        <>
          <Lines title="O que muda" lines={lines} empty="Nada muda na campanha." />
          {!following && <Choices result={result} choices={choices} here={here} views={views} shop={shop} onChange={change} />}
          <Lines title="Fica guardado para o próximo cenário" lines={waits} />
          <Lines title="Na mesa" lines={tableLines(result.plan.table, event.id)} />
        </>
      )}
      {following ? (
        <p className="text-body">A mesa ainda vai aplicar este evento à campanha.</p>
      ) : (
        <Button variant="text" className="self-start text-left" onClick={() => void forgetEvent(campaignId, contentId).then((gone) => gone && navigate(back.to, { replace: true }))}>
          Desfazer: a carta era outra
        </Button>
      )}
    </Frame>
  )
}

/** The option chosen and the results that apply. The others of the same option stay folded: they are on the card too. */
function ChosenCard({ event, play, readings, applied, gate, party }: { event: EventView; play: EventPlayRow; readings: EventOutcomeView[][]; applied: number[][]; gate: Gate; party: EventMember[] }) {
  const { option } = splitOption(play.contentId)
  const all = readings.flatMap((outcomes, r) => outcomes.map((view, n) => ({ view, key: `${r}-${n}`, applies: applied[r]?.includes(n) ?? false })))
  const rest = all.filter((o) => !o.applies)
  const outcome = ({ view, key, applies }: (typeof all)[number]) => {
    const condition = conditionText(view.condition, applies, gate, party, view.items)
    return (
      <div key={key} className="flex flex-col gap-1">
        {condition && <p className="text-support font-bold">{condition}</p>}
        <Story text={view.narrative} />
      </div>
    )
  }
  return (
    <Card eventId={event.id} heading={`Vocês escolheram ${option}`}>
      <Story text={event.options.find((o) => o.label === option)?.narrative ?? ''} className="font-bold" />
      {all.filter((o) => o.applies).map(outcome)}
      {rest.length > 0 && (
        <details>
          <summary className="flex min-h-touch items-center text-strong font-bold underline">{rest.length === 1 ? 'Ver o resultado que não valeu' : 'Ver os resultados que não valeram'}</summary>
          <div className="flex flex-col gap-3 pt-1">{rest.map(outcome)}</div>
        </details>
      )}
    </Card>
  )
}

function Lines({ title, lines, empty }: { title: string; lines: string[]; empty?: string }) {
  if (lines.length === 0 && !empty) return null
  return (
    <Panel className="flex flex-col gap-1.5">
      <h2 className="text-strong font-bold">{title}</h2>
      {lines.length === 0 && <p className="text-body">{empty}</p>}
      {lines.map((line) => (
        <p key={line} className="text-body">
          {line}
        </p>
      ))}
    </Panel>
  )
}

/** Only what the table has to decide, in dashed blocks. */
function Choices({ result, choices, here, views, shop, onChange }: { result: EventResult; choices: EventChoices; here: CharacterRow[]; views: EventOutcomeView[]; shop: Shop; onChange: (change: (c: EventChoices) => Partial<EventChoices>) => void }) {
  const items = views.flatMap((v) => v.items)
  const people = here.map((c) => ({ value: c.id, label: c.name }))
  const { handOver } = result
  /** Someone who already has it, or no copy left: it is sold on the spot. */
  const soldNote = (id: string, ownerId: string | undefined) => {
    const item = items.find((i) => String(i.id) === id)
    const owner = here.find((c) => c.id === ownerId)
    if (!item || !owner) return undefined
    const outcome = lootOutcome(supplyItem(item), owner.items, !shop.gate.item(id).locked && shop.copies(item) < 1)
    return outcome.kept ? undefined : `${owner.items.includes(id) ? `${owner.name} já tem` : 'Não sobrou cópia'}: vende na hora por ${sellPrice(item.cost)} de ouro.`
  }
  return (
    <>
      {handOver && (
        <Question title={`Quem entrega ${itemName(items, handOver.item)}?`}>
          <Segmented
            label="Quem entrega o item"
            columns={2}
            options={[...people.filter((p) => handOver.holders.includes(p.value)), { value: NO_ONE, label: 'Ninguém' }]}
            value={handOver.chosen ?? ''}
            onChange={(id) => onChange(() => ({ handOver: id }))}
            optionClassName="bg-ground text-ink"
          />
        </Question>
      )}
      {result.picks.map(({ key, options, picked }) => (
        <Question key={key} title="O que vocês escolhem?">
          <Segmented
            label="O que vocês escolhem"
            columns={1}
            options={options.map((f, i) => ({ value: String(i), label: effectLine(f, views) ?? 'Nada' }))}
            value={picked === undefined ? '' : String(picked)}
            onChange={(i) => onChange((c) => ({ pick: { ...c.pick, [key]: Number(i) } }))}
            optionClassName="bg-ground text-ink text-left"
          />
        </Question>
      ))}
      {result.pay && <SplitQuestion title={`Quem paga ${result.pay.total} de ouro?`} left="pagar" split={result.pay} here={here} onChange={(pay) => onChange(() => ({ pay }))} />}
      {result.gold && <SplitQuestion title={`Como dividir ${result.gold.total} de ouro?`} left="dividir" split={result.gold} here={here} onChange={(gold) => onChange(() => ({ gold }))} />}
      {here.length > 1 &&
        result.items.map(({ key, item }) => {
          const note = soldNote(item, choices.loot[key])
          return (
            <Question key={key} title={`Quem fica com ${itemName(items, item)}?`}>
              <Segmented
                label={`Quem fica com ${itemName(items, item)}`}
                columns={2}
                options={people}
                value={choices.loot[key] ?? ''}
                onChange={(id) => onChange((c) => ({ loot: { ...c.loot, [key]: id } }))}
                optionClassName="bg-ground text-ink"
              />
              {note && <p className="text-support text-ink-soft">{note}</p>}
            </Question>
          )
        })}
    </>
  )
}

function Question({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Panel className="flex flex-col gap-3 border-2 border-dashed border-outline">
      <h2 className="text-strong font-bold">{title}</h2>
      {children}
    </Panel>
  )
}

/** Gold to pay or to share. Nothing to ask when there is only one way. */
function SplitQuestion({ title, left, split, here, onChange }: { title: string; left: string; split: Split; here: CharacterRow[]; onChange: (shares: Record<string, number>) => void }) {
  const able = here.filter((c) => (split.max[c.id] ?? 0) > 0)
  const most = able.reduce((n, c) => n + (split.max[c.id] ?? 0), 0)
  if (able.length < 2 || most === split.total) return null
  const open = split.total - Object.values(split.shares).reduce((a, b) => a + b, 0)
  return (
    <Question title={title}>
      {able.map((c) => {
        const share = split.shares[c.id] ?? 0
        return (
          <Stepper key={c.id} label={c.name} value={share} min={0} max={Math.min(split.max[c.id] ?? 0, share + Math.max(0, open))} onChange={(n) => onChange({ ...split.shares, [c.id]: n })} />
        )
      })}
      <p className="text-support text-ink-soft" role="status">
        {open === 0 ? 'Certo. Diminua de alguém para passar a outro.' : `Falta ${left} ${open} de ouro.`}
      </p>
    </Question>
  )
}

/** What the event changed, from the record kept with it. */
function Applied({ event, play, outcomes, shop, party, campaignId, following, back, applied, onAgain }: PlayProps & { applied: EventApplied; onAgain: () => void }) {
  const once = useOnce(campaignId)
  const [refused, setRefused] = useState(false)
  const { gate } = shop
  const { asked } = useBack(back)
  const others = event.options.filter((o) => o.label !== splitOption(play.contentId).option)
  const read = others.flatMap((o) => (applied.outcomes.length > 1 && !o.outcome.locked ? [o.outcome.content] : []))
  const names = new Map(party.map((c) => [c.id, c.name]))
  const itemLabel = (id: string) => {
    const item = gate.item(id)
    return item.locked ? `item ${id}` : item.content.label
  }
  const { campaignBefore: was, campaignAfter: is } = applied
  const changes = [
    ...characterChanges(applied, itemLabel).flatMap((c) => [
      `${names.get(c.id) ?? 'Alguém'}: ${c.line}`,
      ...(c.sold.length > 0 ? [`Vendido na hora: ${c.sold.join(', ')}`] : []),
      ...(c.levelUp ? [`${names.get(c.id) ?? 'Alguém'} já pode subir para o nível ${c.levelUp}`] : []),
    ]),
    ...(is.reputation === was.reputation ? [] : [`Reputação: ${was.reputation} → ${is.reputation}`]),
    ...(is.prosperityMarks === was.prosperityMarks ? [] : [`Marcas de prosperidade: ${was.prosperityMarks} → ${is.prosperityMarks}`]),
    ...(prosperityLevel(is.prosperityMarks) > prosperityLevel(was.prosperityMarks) ? [`A cidade chegou ao nível ${prosperityLevel(is.prosperityMarks)}: há itens novos na loja`] : []),
    ...applied.achievements.map((key) => {
      const a = gate.achievement(key)
      return `Conquista ${key.startsWith('global:') ? 'global' : 'do grupo'}${a.locked ? '' : `: ${a.content.name}`}`
    }),
    ...applied.scenarios.map((id) => {
      const s = gate.scenario(id)
      return `Novo cenário: ${id}${s.locked ? '' : `. ${s.content.name}`}`
    }),
  ]
  const waiting = hasNext(applied.next) && applied.usedIn === undefined
  const members = party.filter((c) => applied.party.includes(c.id)).map(member)
  return (
    <Frame
      back={back}
      footer={
        <Link to={asked ? back.to : `/campanha/${campaignId}`} className={buttonClasses({ main: true })}>
          {asked ? back.label : 'Ir para a campanha'}
        </Link>
      }
    >
      <ChosenCard event={event} play={play} readings={[outcomes, ...read]} applied={applied.outcomes} gate={gate} party={members} />
      <Lines title="O que mudou" lines={changes} empty="Nada mudou na campanha." />
      <Lines title={waiting ? 'Fica guardado para o próximo cenário' : 'Já valeu em um combate'} lines={nextLines(applied.next)} />
      <Lines title="Na mesa" lines={tableLines(applied.table, event.id)} />
      {once.error && (
        <p role="alert" className="text-body font-bold">
          {once.error}
        </p>
      )}
      {refused && (
        <p role="status" className="text-support">
          Não dá mais para desfazer: algum personagem ou a campanha mudou depois. Ajuste direto na ficha.
        </p>
      )}
      {!following && (
        <div className="flex flex-col items-start">
          {applied.usedIn === undefined && (
            <Button
              variant="text"
              disabled={once.busy}
              onClick={() => void once.run(entityId.reveal(play.syncId), 'undo', () => undoEvent(campaignId, play.contentId)).then((done) => setRefused(done === false))}
            >
              Desfazer
            </Button>
          )}
          {applied.table.card !== 'remove' && !waiting && (
            <Button variant="text" className="text-left" onClick={onAgain}>
              Compramos esta carta de novo
            </Button>
          )}
        </div>
      )}
    </Frame>
  )
}
