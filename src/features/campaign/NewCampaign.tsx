import { useState } from 'react'
import { useNavigate } from 'react-router'
import { createCampaignWithGroup } from '../../db/campaigns.ts'
import { classesLeft } from '../../rules/character.ts'
import { Button } from '../../ui/Button.tsx'
import { ClassSymbol } from '../../ui/ClassSymbol.tsx'
import { PencilIcon, PersonIcon, PlusIcon } from '../../ui/icons.tsx'
import { Panel } from '../../ui/Panel.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { useCampaignGate } from './content.ts'

interface Seat {
  player: string
  name: string
  classId: string
}

interface ClassOption {
  id: string
  label: string
}

const MAX_PEOPLE = 4
const EMPTY_SEAT: Seat = { player: '', name: '', classId: '' }
const joined = new Intl.ListFormat('pt-BR', { type: 'conjunction' })

const isEmpty = (s: Seat) => !s.player.trim() && !s.name.trim() && !s.classId

/** Registers the group and creates the campaign: a line per person, each one filled in a panel over the screen. */
export function NewCampaign() {
  const navigate = useNavigate()
  // A campaign that does not exist yet: only what starts revealed.
  const gate = useCampaignGate(undefined)
  const [name, setName] = useState('')
  const [seats, setSeats] = useState<readonly Seat[]>([])
  /** The person in the panel. */
  const [editing, setEditing] = useState<number>()
  const [busy, setBusy] = useState(false)
  if (!gate) return null

  const classes: ClassOption[] = gate.listClasses().flatMap((c) => (c.locked ? [] : [{ id: c.content.name, label: c.content.label }]))
  const label = (classId: string) => classes.find((c) => c.id === classId)?.label ?? ''
  const ready = seats.filter((s) => s.classId)
  const waiting = seats.flatMap((s) => (s.classId ? [] : [s.player.trim() || s.name.trim()])).filter(Boolean)
  const seat = editing === undefined ? undefined : seats[editing]

  const add = () => {
    setSeats([...seats, EMPTY_SEAT])
    setEditing(seats.length)
  }
  const remove = (index: number) => {
    setSeats((now) => now.filter((_, i) => i !== index))
    setEditing(undefined)
  }
  // Whoever was left blank does not stay on the list.
  const close = () => {
    setSeats((now) => now.filter((s) => !isEmpty(s)))
    setEditing(undefined)
  }

  const create = async () => {
    setBusy(true)
    const id = await createCampaignWithGroup(
      name,
      ready.map((s) => ({ ...s, name: s.name.trim() || label(s.classId) })),
    )
    void navigate(`/campanha/${id}`, { replace: true })
  }

  return (
    <Screen title="Nova campanha" back={{ to: '/campanha', label: 'Voltar às campanhas' }}>
      <TextField label="Nome do grupo" value={name} placeholder="Nossa campanha" onChange={setName} />
      <h2 className="text-strong font-bold">Grupo</h2>
      {seats.length === 0 ? (
        <p className="text-support text-ink-soft">Ninguém ainda. Dá para criar a campanha assim e pôr os personagens depois, na aba Personagens.</p>
      ) : (
        <Panel className="flex flex-col divide-y divide-line py-1">
          {seats.map((s, i) => (
            <button key={i} type="button" onClick={() => setEditing(i)} className="flex min-h-reveal items-center gap-3 py-2 text-left">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-ground text-accent">
                {s.classId ? <ClassSymbol id={s.classId} className="size-7" /> : <PersonIcon />}
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-body font-bold break-words">{s.player.trim() || `Pessoa ${i + 1}`}</span>
                <span className="text-support break-words text-ink-soft">{[s.name.trim(), label(s.classId) || 'falta a classe'].filter(Boolean).join(', ')}</span>
              </span>
              <PencilIcon />
            </button>
          ))}
        </Panel>
      )}
      {seats.length < MAX_PEOPLE && (
        <Button variant="secondary" onClick={add}>
          <PlusIcon />
          Adicionar pessoa
        </Button>
      )}
      {!seat && waiting.length > 0 && (
        <p role="status" className="text-support text-ink-soft">
          Falta a classe de {joined.format(waiting)}. Quem ficar sem classe não entra agora, mas pode entrar depois na aba Personagens.
        </p>
      )}
      <div className="mt-auto pt-2">
        <Button main disabled={busy} onClick={() => void create()}>
          {ready.length === 0 ? 'Criar campanha' : ready.length === 1 ? 'Criar com 1 personagem' : `Criar com ${ready.length} personagens`}
        </Button>
      </div>
      {seat && editing !== undefined && (
        <PersonSheet
          number={editing + 1}
          seat={seat}
          classes={classes}
          free={classesLeft(
            classes.map((c) => c.id),
            seats.map((s) => s.classId),
            editing,
          )}
          onChange={(part) => setSeats((now) => now.map((s, i) => (i === editing ? { ...s, ...part } : s)))}
          onRemove={() => remove(editing)}
          onClose={close}
        />
      )}
    </Screen>
  )
}

interface PersonSheetProps {
  number: number
  seat: Seat
  classes: readonly ClassOption[]
  /** The classes nobody else has. */
  free: readonly string[]
  onChange: (part: Partial<Seat>) => void
  onRemove: () => void
  onClose: () => void
}

/** One person: who plays, the character's name and the class. Each field has the whole width, so that long names fit. */
function PersonSheet({ number, seat, classes, free, onChange, onRemove, onClose }: PersonSheetProps) {
  return (
    <Sheet
      title={`Pessoa ${number}`}
      onClose={onClose}
      footer={
        <div className="flex flex-col gap-1">
          <Button main tone="ink" onClick={onClose}>
            Pronto
          </Button>
          <Button variant="text" onClick={onRemove}>
            Tirar do grupo
          </Button>
        </div>
      }
    >
      <TextField label="Quem joga" value={seat.player} onChange={(player) => onChange({ player })} />
      <TextField label="Nome do personagem" value={seat.name} placeholder={classes.find((c) => c.id === seat.classId)?.label ?? ''} onChange={(name) => onChange({ name })} />
      <div className="flex flex-col gap-1">
        <span className="text-support">Classe</span>
        <div
          role="radiogroup"
          aria-label="Classe"
          // Two per line when the longest name fits: border, padding, symbol, gap and name.
          className="grid grid-cols-[repeat(auto-fit,minmax(calc(4px+3.25rem+var(--class-name)),1fr))] gap-2 text-support font-bold"
        >
          {classes.map((c) => {
            const on = c.id === seat.classId
            return (
              <button
                key={c.id}
                type="button"
                role="radio"
                aria-checked={on}
                disabled={!free.includes(c.id)}
                onClick={() => onChange({ classId: on ? '' : c.id })}
                className={`flex min-h-hp-button items-center gap-2 rounded-base border-2 px-2 text-left disabled:opacity-40 ${on ? 'border-ink bg-ink text-on-accent' : 'border-ground bg-ground text-ink'}`}
              >
                <ClassSymbol id={c.id} className="size-7 shrink-0" />
                <span className="min-w-0">{c.label}</span>
              </button>
            )
          })}
        </div>
      </div>
    </Sheet>
  )
}

function TextField({ label, value, placeholder, onChange }: { label: string; value: string; placeholder?: string; onChange: (value: string) => void }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-support">{label}</span>
      <input
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        autoComplete="off"
        className="min-h-touch w-full rounded-base border-2 border-outline bg-sunken px-3 text-body text-ink placeholder:text-ink-soft"
      />
    </label>
  )
}
