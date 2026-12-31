import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { doorsApart, roomAccess, type RoomAccess } from '../../rules/rooms.ts'
import { Button } from '../../ui/Button.tsx'
import { buttonClasses } from '../../ui/buttonClasses.ts'
import { ChestIcon, DoorIcon } from '../../ui/icons.tsx'
import { useCombat } from './combat-context.ts'
import { monsterLabel, rankLabel, type RoomInfo } from './content.ts'

/**
 * Open rooms are filled, the ones that can be opened now have the button, and the ones behind them are only outlined
 * and say what to open first. A chest is opened from its room, once the room is open.
 */
const LOOKS: Record<RoomAccess['state'], { block: string; icon: string; door: string }> = {
  open: { block: 'bg-line', icon: 'text-ink', door: 'Aberta' },
  ready: { block: 'bg-ground', icon: 'text-accent', door: 'Fechada, dá para abrir' },
  behind: { block: 'border-2 border-line', icon: 'text-outline', door: 'Fechada' },
}

export function Rooms({ rooms, onOpen }: { rooms: readonly RoomInfo[]; onOpen: (room: RoomInfo) => void }) {
  const { state } = useCombat()
  const isOpen = (room: RoomInfo) => state.openedRooms.includes(room.id)
  // Rooms of a section enter when the book says so: no door of the map leads to them.
  const own = rooms.filter((r) => r.section === undefined)
  const access = roomAccess(
    own.map((r) => ({ roomNumber: r.roomNumber, rooms: r.leadsTo })),
    new Set(own.filter(isOpen).map((r) => r.roomNumber)),
  )
  const apart = doorsApart(access)
  return rooms.map((room) => {
    const ownAccess = room.section === undefined ? access.get(room.roomNumber) : undefined
    return <Room key={room.id} room={room} access={ownAccess ?? (isOpen(room) ? { state: 'open' } : { state: 'ready', from: [] })} sayWhere={apart} onOpen={onOpen} />
  })
}

function Room({ room, access, sayWhere, onOpen }: { room: RoomInfo; access: RoomAccess; sayWhere: boolean; onOpen: (room: RoomInfo) => void }) {
  const { gate, following } = useCombat()
  const look = LOOKS[access.state]
  const isClosed = (chest: number) => gate.chest(chest).locked
  return (
    <section aria-label={`Sala ${room.roomNumber}`} className={`flex flex-col gap-2 rounded-base px-4 py-3 text-ink ${look.block}`}>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <span className="flex items-center gap-2.5">
          <span role="img" aria-label={look.door} className={look.icon}>
            <DoorIcon open={access.state === 'open'} />
          </span>
          <h4 className="font-display text-name font-medium">Sala {room.roomNumber}</h4>
        </span>
        {room.section && <span className="text-small text-ink-soft">{room.section}</span>}
        {access.state !== 'open' &&
          room.chests.map((chest) => (
            <ChestName key={chest} chest={chest} closed={isClosed(chest)} className="text-ink-soft" />
          ))}
      </div>
      <p className="text-support">{describeSpawns(room, (id) => monsterLabel(gate, id))}</p>

      {access.state === 'open' &&
        room.chests.map((chest) => {
          const closed = isClosed(chest)
          return (
            <div key={chest} className="flex min-h-14 items-center justify-between gap-2 rounded-base bg-ground py-1 pr-1 pl-3">
              <ChestName chest={chest} closed={closed} iconClassName="text-accent" />
              {!(following && closed) && (
                <Link
                  to={`/combate/bau/${chest}`}
                  aria-label={`${closed ? 'Abrir' : 'Ver'} o baú ${chest}`}
                  className={`min-w-24 ${buttonClasses(closed ? { tone: 'ink' } : { variant: 'secondary' })}`}
                >
                  {closed ? 'Abrir' : 'Ver'}
                </Link>
              )}
            </div>
          )
        })}

      {access.state === 'behind' && <p className="text-strong font-bold">{openFirst(access)}</p>}
      {access.state === 'ready' && sayWhere && access.from.length > 0 && <p className="text-strong font-bold">A porta fica na sala {access.from.join(' ou na ')}</p>}
      {access.state === 'ready' &&
        (following ? (
          <p className="text-support text-ink-soft">Porta fechada</p>
        ) : (
          <Button
            tone="ink"
            aria-label={`Abrimos a porta da sala ${room.roomNumber}${room.mark ? `, marcada com ${room.mark} no livro` : ''}`}
            onClick={() => onOpen(room)}
          >
            <DoorIcon />
            Abrimos a porta
            {room.mark && <BookMark>{room.mark}</BookMark>}
          </Button>
        ))}
    </section>
  )
}

/** "65 fechado", with the chest's icon. A chest is always named by its number alone, before and after it is opened. */
function ChestName({ chest, closed, className = '', iconClassName = '' }: { chest: number; closed: boolean; className?: string; iconClassName?: string }) {
  return (
    <span className={`flex items-center gap-2 ${className}`}>
      <span role="img" aria-label="Baú" className={iconClassName}>
        <ChestIcon open={!closed} />
      </span>
      <span className="text-body font-bold">{chest}</span>
      <span className="text-support">{closed ? 'fechado' : 'aberto'}</span>
    </span>
  )
}

/** The letter or number the scenario book prints on the door. It is not the room number, which is the app's. */
function BookMark({ children }: { children: ReactNode }) {
  return <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-ground text-support font-bold text-ink">{children}</span>
}

/** "Abram a sala 3 ou a 6 primeiro", "Abram as salas 2 e 3 primeiro". */
function openFirst({ need, first }: Extract<RoomAccess, { state: 'behind' }>): string {
  if (need === 'any') return `Abram a sala ${first.join(' ou a ')} primeiro`
  return `Abram as salas ${first.slice(0, -1).join(', ')} e ${first.at(-1)} primeiro`
}

/** "Guarda Bandido: 2 normais e 1 elite", per monster type. */
function describeSpawns(room: RoomInfo, label: (id: string) => string): string {
  if (room.spawns.length === 0) return 'Sem monstros para este número de heróis.'
  const byMonster = new Map<string, Record<string, number>>()
  for (const s of room.spawns) {
    const counts = byMonster.get(s.monsterId) ?? {}
    counts[s.rank] = (counts[s.rank] ?? 0) + 1
    byMonster.set(s.monsterId, counts)
  }
  return [...byMonster.entries()]
    .map(([id, counts]) => {
      const parts = Object.entries(counts).map(([rank, n]) => {
        const word = rankLabel(rank as 'normal').toLowerCase()
        return `${n} ${n > 1 ? (rank === 'normal' ? 'normais' : `${word}s`) : word}`
      })
      return `${label(id)}: ${parts.join(' e ')}`
    })
    .join('. ')
}
