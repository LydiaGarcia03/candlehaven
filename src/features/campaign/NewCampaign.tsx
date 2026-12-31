import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { createCampaignWithGroup } from '../../db/campaigns.ts'
import { classesLeft } from '../../rules/character.ts'
import { Button } from '../../ui/Button.tsx'
import { Panel } from '../../ui/Panel.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { Segmented } from '../../ui/Segmented.tsx'
import { useCampaignGate } from './content.ts'

interface Seat {
  player: string
  name: string
  classId: string
}

const SIZES = [1, 2, 3, 4]
const EMPTY_SEAT: Seat = { player: '', name: '', classId: '' }
const FIELD = 'min-h-touch w-full min-w-0 rounded-base border-2 border-outline px-3 text-body text-ink placeholder:text-ink-soft'
const joined = new Intl.ListFormat('pt-BR', { type: 'conjunction' })

/** Registers the group and creates the campaign: its name and, for each person, who plays, the character and the class. */
export function NewCampaign() {
  const navigate = useNavigate()
  // A campaign that does not exist yet: only what starts revealed.
  const gate = useCampaignGate(undefined)
  const [name, setName] = useState('')
  const [size, setSize] = useState(2)
  const [seats, setSeats] = useState<readonly Seat[]>(() => SIZES.map(() => EMPTY_SEAT))
  const [busy, setBusy] = useState(false)
  if (!gate) return null

  const classes = gate.listClasses().flatMap((c) => (c.locked ? [] : [c.content]))
  const label = (classId: string) => classes.find((c) => c.name === classId)?.label ?? ''
  const group = seats.slice(0, size)
  const ready = group.filter((s) => s.classId)
  const waiting = group.filter((s) => !s.classId).flatMap((s) => s.player.trim() || s.name.trim() || [])

  const change = (index: number, part: Partial<Seat>) => setSeats((now) => now.map((s, i) => (i === index ? { ...s, ...part } : s)))
  // Someone beyond the chosen size may still hold the class: it goes to who is at the table.
  const chooseClass = (index: number, classId: string) =>
    setSeats((now) => now.map((s, i) => (i === index ? { ...s, classId } : classId && s.classId === classId ? { ...s, classId: '' } : s)))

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
      <Field label="Nome do grupo">
        <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Nossa campanha" autoComplete="off" className={`${FIELD} bg-sunken`} />
      </Field>
      <div className="flex flex-col gap-1">
        <span className="text-support">Quantas pessoas?</span>
        <Segmented
          label="Quantas pessoas?"
          options={SIZES.map((n) => ({ value: String(n), label: n, className: n === size ? 'bg-ink text-on-accent' : 'bg-surface text-ink' }))}
          optionClassName=""
          value={String(size)}
          onChange={(value) => setSize(Number(value))}
        />
      </div>
      <Panel className="flex flex-col divide-y divide-line py-1">
        {group.map((seat, i) => (
          <div key={i} role="group" aria-label={`Pessoa ${i + 1}`} className="grid grid-cols-2 gap-2 py-3">
            <Field label="Quem joga">
              <input value={seat.player} onChange={(event) => change(i, { player: event.target.value })} autoComplete="off" className={`${FIELD} bg-sunken`} />
            </Field>
            <Field label="Personagem">
              <input
                value={seat.name}
                placeholder={label(seat.classId)}
                onChange={(event) => change(i, { name: event.target.value })}
                autoComplete="off"
                className={`${FIELD} bg-sunken`}
              />
            </Field>
            <select aria-label="Classe" value={seat.classId} onChange={(event) => chooseClass(i, event.target.value)} className={`${FIELD} col-span-2 bg-ground font-bold`}>
              <option value="">Escolha a classe</option>
              {classesLeft(
                classes.map((c) => c.name),
                group.map((s) => s.classId),
                i,
              ).map((id) => (
                <option key={id} value={id}>
                  {label(id)}
                </option>
              ))}
            </select>
          </div>
        ))}
      </Panel>
      {waiting.length > 0 && (
        <p role="status" className="text-support text-ink-soft">
          Falta a classe de {joined.format(waiting)}. Quem ficar sem classe não entra agora, mas pode entrar depois na aba Personagens.
        </p>
      )}
      <div className="mt-auto pt-2">
        <Button main disabled={busy} onClick={() => void create()}>
          {ready.length === 0 ? 'Criar campanha' : ready.length === 1 ? 'Criar com 1 personagem' : `Criar com ${ready.length} personagens`}
        </Button>
      </div>
    </Screen>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1">
      <span className="text-support">{label}</span>
      {children}
    </label>
  )
}
