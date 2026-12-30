import { useState } from 'react'
import { Link } from 'react-router'
import { heroes, heroTallies, openRoom, setMode, setObjectiveNote } from '../../rules/combat.ts'
import { scenarioResults } from '../../rules/scenario-end.ts'
import { BackLink } from '../../ui/BackLink.tsx'
import { Button } from '../../ui/Button.tsx'
import { buttonClasses } from '../../ui/buttonClasses.ts'
import { renderMarkup } from '../../ui/markup.ts'
import { Panel } from '../../ui/Panel.tsx'
import { Segmented } from '../../ui/Segmented.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { AskHealth } from './AskHealth.tsx'
import { joinNames } from '../campaign/event-text.ts'
import { useCombat } from './combat-context.ts'
import { OUTCOME_WORD, useEndAgreement } from './useEndAgreement.ts'
import { monsterLabel, rankLabel, roomMonsters, scenarioRooms, type RoomInfo, type UnknownHealth } from './content.ts'
import { MODE_HINTS, MODE_OPTIONS } from './modes.ts'

/** Tapping "Rodada 3": way back to the campaign, rooms and doors, chests, objective, mode and the end. */
export function ScenarioSheet({ onClose }: { onClose: () => void }) {
  const { state, gate, act, monsterContext, following } = useCombat()
  const [ending, setEnding] = useState(false)
  const [asking, setAsking] = useState<{ room: RoomInfo; unknown: UnknownHealth[] }>()
  const scenario = gate.scenario(state.scenarioId)
  if (scenario.locked) return null
  const view = scenario.content
  const rooms = scenarioRooms(view, monsterContext.characterCount)
  const resolveData = (key: string) => (key.startsWith('data.monster.') ? monsterLabel(gate, key.slice('data.monster.'.length)) : undefined)

  const open = (room: RoomInfo, entered: Record<string, number> = {}) => {
    const prepared = roomMonsters(gate, room, monsterContext, entered)
    if (prepared.unknown.length > 0) {
      setAsking({ room, unknown: prepared.unknown })
      return
    }
    act(`Abrimos a porta: sala ${room.roomNumber}`, (s) => openRoom(s, room.id, prepared.monsters))
  }

  if (ending) return <EndSheet onClose={onClose} onBack={() => setEnding(false)} />

  return (
    <>
      <Sheet title={`${view.id}. ${view.name}`} onClose={onClose}>
        <BackLink to="/campanha" label="Voltar à campanha" />

        <Panel inset className="flex flex-col gap-2">
          <h3 className="text-strong font-bold">Objetivo</h3>
          <p className="text-support text-ink-soft">Veja o objetivo no livro de cenários.{following ? '' : ' Anote aqui, se quiser.'}</p>
          {following ? state.objectiveNote && <p className="text-body whitespace-pre-line">{state.objectiveNote}</p> : <textarea
            defaultValue={state.objectiveNote}
            onBlur={(event) => {
              const note = event.target.value
              if (note !== state.objectiveNote) act('Anotação do objetivo', (s) => setObjectiveNote(s, note))
            }}
            rows={2}
            aria-label="Anotação do objetivo"
            className="rounded-base border-2 border-outline bg-sunken p-3 text-body text-ink"
          />}
        </Panel>

        {view.ruleTexts.length > 0 && (
          <Panel inset className="flex flex-col gap-2">
            <h3 className="text-strong font-bold">Regras especiais</h3>
            {view.ruleTexts.map((text, index) => (
              <p key={index} className="text-body">
                {renderMarkup(text, { resolveData })}
              </p>
            ))}
          </Panel>
        )}

        <h3 className="text-strong font-bold">Salas</h3>
        {rooms.map((room) => {
          const opened = state.openedRooms.includes(room.id)
          return (
            <Panel key={room.id} inset className="flex flex-col gap-2">
              <div className="flex items-baseline justify-between gap-2">
                <h4 className="font-display text-name font-medium">Sala {room.roomNumber}</h4>
                {room.section && <span className="text-small text-ink-soft">{room.section}</span>}
              </div>
              <p className="text-support">{describeSpawns(room, (id) => monsterLabel(gate, id))}</p>
              {room.chests.map((chest) => following && gate.chest(chest).locked ? (
                <p key={chest} className="text-support text-ink-soft">
                  Baú {chest}, fechado
                </p>
              ) : (
                <Link key={chest} to={`/combate/bau/${chest}`} className={`${buttonClasses({ variant: 'secondary' })}`}>
                  Baú {chest}, {gate.chest(chest).locked ? 'fechado' : 'aberto'}
                </Link>
              ))}
              {opened ? (
                <p className="text-strong font-bold">Porta aberta</p>
              ) : following ? (
                <p className="text-support text-ink-soft">Porta fechada</p>
              ) : (
                <Button tone="ink" onClick={() => open(room)}>Abrimos a porta</Button>
              )}
            </Panel>
          )
        })}

        {!following && <>
        <h3 className="text-strong font-bold">Modo do combate</h3>
        <Segmented
          label="Modo do combate"
          options={MODE_OPTIONS}
          value={state.mode}
          onChange={(mode) => act(`Modo: ${MODE_OPTIONS.find((o) => o.value === mode)?.label ?? mode}`, (s) => setMode(s, mode))}
          optionClassName="bg-ground text-ink"
        />
        <p className="text-support text-ink-soft">{MODE_HINTS[state.mode]}</p>

        <Button variant="secondary" onClick={() => setEnding(true)}>
          Encerrar cenário
        </Button>
        </>}
      </Sheet>
      {asking && (
        <AskHealth
          unknown={asking.unknown}
          onClose={() => setAsking(undefined)}
          onDone={(entered) => {
            const room = asking.room
            setAsking(undefined)
            open(room, entered)
          }}
        />
      )}
    </>
  )
}

/** "2 normais e 1 elite de Guarda Bandido", per monster type. */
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

/** Victory or defeat, with what each hero takes from the scenario. Undoable, so no confirmation. */
function EndSheet({ onClose, onBack }: { onClose: () => void; onBack: () => void }) {
  const { state } = useCombat()
  const { loading, shared, role, live, members, others, agreement, error, ask, end } = useEndAgreement()
  const [outcome, setOutcome] = useState<'victory' | 'defeat'>('victory')
  const [busy, setBusy] = useState(false)
  // Whoever created the campaign ends it alone. Someone who plays along needs those with the app open to agree.
  const together = shared && role !== 'owner'
  const connected = live && members !== undefined
  const vote = together && (!connected || others.length > 0)
  const owner = members?.find((m) => m.role === 'owner')?.name
  const askTable = () => {
    setBusy(true)
    void ask(outcome).then((sent) => (sent ? onClose() : setBusy(false)))
  }
  const results = scenarioResults(heroTallies(state), state.level, outcome === 'victory')
  const names = new Map(heroes(state).map((h) => [h.key, h.name]))
  return (
    <Sheet
      title="Encerrar cenário"
      onClose={onBack}
      footer={
        <Button main disabled={busy || loading || (vote && (!connected || agreement !== undefined))} onClick={() => (vote ? askTable() : end(outcome))}>
          {vote ? 'Concordar em encerrar' : 'Encerrar'} com {OUTCOME_WORD[outcome]}
        </Button>
      }
    >
      {vote && (
        <p className="text-body" role="status">
          {live && !connected
            ? 'Vendo quem está com o app aberto…'
            : !connected
            ? `Sem conexão, só ${owner ?? 'quem criou a campanha'} pode encerrar.`
            : agreement
              ? 'Já há um pedido para encerrar. Concorde no botão que está embaixo do combate.'
              : `O cenário encerra quando todos com o app aberto concordarem: você, ${joinNames(others.map((m) => m.name))}.${owner ? ` ${owner} também pode encerrar sem esperar.` : ''}`}
        </p>
      )}
      {error && (
        <p role="alert" className="text-body font-bold">
          {error}
        </p>
      )}
      <Segmented
        label="Resultado"
        options={[
          { value: 'victory', label: 'Vitória' },
          { value: 'defeat', label: 'Derrota' },
        ]}
        value={outcome}
        onChange={setOutcome}
        optionClassName="bg-ground text-ink"
      />
      <ResultsList results={results} names={names} />
      <p className="text-support text-ink-soft">XP e ouro ficam mesmo na derrota. XP bônus só na vitória. Moedas não coletadas se perdem.</p>
    </Sheet>
  )
}

export function ResultsList({ results, names }: { results: ReturnType<typeof scenarioResults>; names: Map<string, string> }) {
  return (
    <ul className="flex flex-col gap-2">
      {results.map((r) => (
        <li key={r.id} className="flex flex-col rounded-base bg-ground p-3 text-ink">
          <span className="font-display text-name font-medium">{names.get(r.id)}</span>
          <span className="text-body">
            XP {r.xp}
            {r.bonusXp > 0 ? ` + ${r.bonusXp} de bônus = ${r.totalXp}` : ''}
          </span>
          <span className="text-body">
            {r.coins} moeda{r.coins === 1 ? '' : 's'} = {r.coinGold} de ouro{r.gold > r.coinGold ? `, mais ${r.gold - r.coinGold} de baús = ${r.gold}` : ''}
          </span>
        </li>
      ))}
    </ul>
  )
}
