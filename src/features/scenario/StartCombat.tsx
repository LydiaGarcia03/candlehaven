import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { addCampaignReveal, campaignCharacters, getCampaign, hasActiveCharacters } from '../../db/campaigns.ts'
import type { CharacterRow } from '../../db/database.ts'
import { splitOption, startRunWithEvents, waitingEvents } from '../../db/events.ts'
import { startRun } from '../../db/runs.ts'
import type { RevealRef } from '../../reveal/index.ts'
import { createCombat, openRoom, type CombatMode, type CombatState, type NewHero } from '../../rules/combat.ts'
import { roadEvent } from '../../rules/city.ts'
import { takenItems } from '../../rules/items.ts'
import { appliesToHeroes, startWith } from '../../rules/next-scenario.ts'
import { DIFFICULTIES, MAX_LEVEL, MIN_LEVEL, recommendedLevel, type Difficulty } from '../../rules/scenario-level.ts'
import { Button } from '../../ui/Button.tsx'
import { CheckRow } from '../../ui/CheckRow.tsx'
import { HoldToReveal } from '../../ui/HoldToReveal.tsx'
import { IconButton, TrashIcon } from '../../ui/icons.tsx'
import { NumberPad } from '../../ui/NumberPad.tsx'
import { Panel } from '../../ui/Panel.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { Segmented } from '../../ui/Segmented.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { Toggle } from '../../ui/Toggle.tsx'
import { useCampaignScenarios } from '../campaign/content.ts'
import { blessingLine, eventTitle, nextLines } from '../campaign/event-text.ts'
import { EventCall } from '../campaign/EventCall.tsx'
import { ORIGIN_BY_NUMBER } from '../campaign/scenarios.ts'
import { useVisit } from '../campaign/useVisit.ts'
import { EquipSheet } from '../character/EquipSheet.tsx'
import { slotLookup } from '../character/items.ts'
import { AskHealth } from './AskHealth.tsx'
import { BorrowHero } from './BorrowHero.tsx'
import { borrowedLine, type BorrowedHero } from './borrowed.ts'
import { heroMaxHp, roomMonsters, runDiscoveries, scenarioRooms, useGate, type UnknownHealth } from './content.ts'
import { MODE_HINTS, MODE_OPTIONS } from './modes.ts'
import { PlaceAndScenario, ScenarioPicker, type ScenarioOption } from './ScenarioChoice.tsx'
import { Stepper } from './Stepper.tsx'

const DIFFICULTY_LABELS: Record<Difficulty, string> = { easy: 'Fácil', normal: 'Normal', hard: 'Difícil', veryHard: 'Muito difícil' }

interface HeroDraft {
  characterId?: string
  classId: string
  name: string
  level: number
  items?: string[]
  /** One-off fights: brought from a campaign, just as it is there. */
  borrowed?: BorrowedHero
}

const MAX_HEROES = 4

/**
 * Set up a fight: scenario, heroes, difficulty and mode. Without a campaign it is a one-off scenario, whose
 * discoveries count only for it; it may borrow characters from the campaigns. With one, the heroes are the campaign's characters, the scenarios are those
 * to play, and a scenario unlocked by number is recorded in the campaign.
 */
export function StartCombat({ campaignId, fromCampaign = false }: { campaignId?: string; fromCampaign?: boolean } = {}) {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  // The scenario tapped on the campaign's list, or the one chosen before the road event.
  const [params] = useSearchParams()
  const asked = params.get('cenario') ?? undefined
  /** One-off fights: the campaign whose list this one came from, to play again a scenario it has won. */
  const replayOf = campaignId ? undefined : (params.get('campanha') ?? undefined)
  const visit = useVisit(campaignId ?? '')
  const [skippedRoad, setSkippedRoad] = useState(false)
  const [reveals, setReveals] = useState<RevealRef[]>([])
  const campaignScenarios = useCampaignScenarios(campaignId ?? replayOf ?? '')
  // Only what that campaign has already revealed comes along: the address alone reveals nothing.
  const known = replayOf && asked && campaignScenarios && !campaignScenarios.gate.scenario(asked).locked ? asked : undefined
  const fightReveals = useMemo<RevealRef[]>(() => (known === undefined ? reveals : [{ kind: 'scenario', id: known }, ...reveals]), [known, reveals])
  const localGate = useGate(useMemo(() => runDiscoveries(fightReveals), [fightReveals]))
  const campaign = useLiveQuery(async () => (campaignId ? ((await getCampaign(campaignId)) ?? null) : null), [campaignId])
  const characters = useLiveQuery(async (): Promise<CharacterRow[]> => (campaignId ? campaignCharacters(campaignId) : []), [campaignId])
  const waiting = useLiveQuery(async () => (campaignId ? waitingEvents(campaignId) : []), [campaignId])
  const [withEvents, setWithEvents] = useState(true)
  const hasCharacters = useLiveQuery(() => hasActiveCharacters()) ?? false
  const gate = campaignId ? campaignScenarios?.gate : localGate
  const [pickedScenario, setScenarioId] = useState<string | undefined>(asked)
  const [drafts, setDrafts] = useState<HeroDraft[]>([])
  const [benched, setBenched] = useState<string[]>([])
  const [difficulty, setDifficulty] = useState<Difficulty>('normal')
  const [solo, setSolo] = useState(false)
  const [mode, setMode] = useState<CombatMode>('tracking')
  const [levelOverride, setLevelOverride] = useState<number>()
  const [asking, setAsking] = useState<'scenario' | 'number' | { reveal: string } | undefined>()
  const [borrowing, setBorrowing] = useState(false)
  const [notice, setNotice] = useState<string>()
  const [equipping, setEquipping] = useState<string>()
  const [pending, setPending] = useState<{ state: CombatState; unknown: UnknownHealth[] }>()

  if (!gate || !characters || !waiting || (campaignId && (!campaign || !visit)) || (replayOf && !campaignScenarios)) {
    return (
      <Screen title="Começar combate">
        <p className="text-body text-ink-soft" role="status">
          Carregando…
        </p>
      </Screen>
    )
  }

  const openRows = campaignScenarios?.rows.filter((r) => r.situation === 'open') ?? []
  const openIds = openRows.map((r) => r.id)
  const oneOffNote = (id: string) => (id === known ? 'Já liberado na campanha' : reveals.some((r) => r.id === id) ? 'Liberado pelo número' : 'Cenário inicial')
  const scenarios: ScenarioOption[] = campaignId ? openRows : gate.listScenarios().map((s) => ({ id: s.id, name: s.content.name, note: oneOffNote(s.id) }))
  const back = replayOf
    ? { to: `/campanha/${replayOf}/cenarios`, label: 'Voltar aos cenários' }
    : campaignId && fromCampaign
      ? { to: `/campanha/${campaignId}`, label: 'Voltar à campanha' }
      : { to: '/combate', label: 'Voltar a Combate' }
  const scenarioId = pickedScenario ?? (campaignId ? (scenarios[0]?.id ?? '') : '1')
  const slotOf = slotLookup(gate)
  const heroes: HeroDraft[] = campaignId
    ? characters
        .filter((c) => !benched.includes(c.id))
        .map((c) => ({ characterId: c.id, classId: c.classId, name: c.name, level: c.level, items: takenItems(c.equipped, c.items, slotOf, c.level) }))
    : drafts
  const equipped = characters.find((c) => c.id === equipping)
  const classes = gate.listClasses().flatMap((c) => (c.locked ? [] : [c.content]))
  const recommended = recommendedLevel(heroes.map((h) => h.level), difficulty)
  const level = levelOverride ?? recommended
  const scenario = gate.scenario(scenarioId)
  const road = visit
    ? visit.road
      ? 'read'
      : roadEvent({ played: visit.played, last: visit.campaign.visit?.scenarioId, next: scenarioId, linked: gate.linkedScenarios(visit.campaign.visit?.scenarioId ?? '', scenarioId) })
    : 'none'
  const blessed = characters.filter((c) => !benched.includes(c.id) && (c.blessings ?? 0) > 0)
  const ready = heroes.length > 0 && heroes.length <= MAX_HEROES && !scenario.locked && (!campaignId || openIds.includes(scenarioId))

  const addHero = (classId: string) => {
    const c = classes.find((x) => x.name === classId)
    setDrafts((list) => [...list, { classId, name: c?.label ?? classId, level: 1 }])
  }
  const updateHero = (index: number, change: Partial<HeroDraft>) => setDrafts((list) => list.map((h, i) => (i === index ? { ...h, ...change } : h)))

  const build = (entered: Record<string, number> = {}) => {
    if (scenario.locked) return
    let state = createCombat({
      scenarioId,
      mode,
      level,
      difficulty,
      solo,
      heroes: heroes.map((h): NewHero => ({
        ...(h.characterId === undefined ? {} : { characterId: h.characterId }),
        classId: h.classId,
        name: h.name.trim() || h.classId,
        level: h.level,
        maxHp: h.borrowed?.maxHp ?? heroMaxHp(gate, h.classId, h.level) ?? 1,
        ...(h.items ? { items: h.items } : {}),
      })),
      reveals: [...fightReveals, ...heroes.flatMap((h) => h.borrowed?.reveals ?? [])],
    })
    if (withEvents) for (const { applied } of waiting) if (applied) state = startWith(state, applied.party, applied.next)
    const ctx = { level, solo, characterCount: heroes.length }
    const unknown: UnknownHealth[] = []
    for (const room of scenarioRooms(scenario.content, heroes.length).filter((r) => r.initial)) {
      const prepared = roomMonsters(gate, room, ctx, entered)
      unknown.push(...prepared.unknown)
      state = openRoom(state, room.id, prepared.monsters)
    }
    if (unknown.length > 0) setPending({ state, unknown })
    else {
      const started = campaignId ? startRunWithEvents(state, campaignId, waiting.map((w) => w.contentId)) : startRun(state)
      void started.then(() => navigate('/combate'))
    }
  }

  const pickNumber = (n: number) => {
    const id = String(n)
    setNotice(undefined)
    if (!gate.scenarioExists(id)) {
      setAsking(undefined)
      setNotice(`Não há cenário ${id} na campanha principal. Confira o número.`)
    } else if (!gate.scenario(id).locked) {
      setAsking(undefined)
      if (campaignId && !openIds.includes(id)) setNotice(`O cenário ${id} já está na lista, mas não está para jogar.`)
      else setScenarioId(id)
    } else setAsking({ reveal: id })
  }

  const reveal = (id: string) => {
    setAsking(undefined)
    if (campaignId) void addCampaignReveal(campaignId, { kind: 'scenario', id }, ORIGIN_BY_NUMBER)
    else setReveals((list) => [...list, { kind: 'scenario', id }])
    setScenarioId(id)
  }

  return (
    <Screen title="Começar combate" back={back}>
      <PlaceAndScenario
        campaignName={campaign?.name}
        chosen={scenarios.find((s) => s.id === scenarioId)}
        others={scenarios.filter((s) => s.id !== scenarioId).length}
        notice={notice}
        onChange={() => setAsking('scenario')}
      />

      {campaignId && (road === 'read' || (road === 'needed' && !skippedRoad)) && (
        <EventCall campaignId={campaignId} type="road" play={visit?.road} gate={gate} back={{ to: `${pathname}?cenario=${scenarioId}`, label: 'Montar o combate' }}>
          <button
            type="button"
            onClick={() => setSkippedRoad(true)}
            className="flex min-h-touch items-center justify-center rounded-base border-2 border-on-accent px-3 py-2 text-center text-strong font-bold"
          >
            Pular: vinculado a Gloomhaven ou modo casual
          </button>
        </EventCall>
      )}
      {(road === 'same' || road === 'linked' || (road === 'needed' && skippedRoad)) && (
        <Panel className="flex flex-col items-start">
          <p className="text-body">{road === 'same' ? 'Sem evento de estrada: é o mesmo cenário de antes.' : road === 'linked' ? 'Sem evento de estrada: este cenário é vinculado ao anterior.' : 'Evento de estrada pulado.'}</p>
          {road === 'needed' && (
            <Button variant="text" onClick={() => setSkippedRoad(false)}>
              Ler o evento
            </Button>
          )}
        </Panel>
      )}

      {campaignId ? (
        <Panel className="flex flex-col gap-1">
          <h2 className="pb-1 text-strong font-bold">Quem vai</h2>
          {characters.length === 0 && <p className="text-body">Nenhum personagem nesta campanha. Crie na aba Personagens.</p>}
          {characters.map((c) => {
            const going = !benched.includes(c.id)
            return (
              <div key={c.id} className="flex flex-col gap-1 border-b border-line pb-2 last:border-b-0 last:pb-0">
                <CheckRow
                  title={c.name}
                  checked={going}
                  onToggle={() => setBenched((list) => (going ? [...list, c.id] : list.filter((id) => id !== c.id)))}
                >
                  {[c.player, `nível ${c.level}`].filter(Boolean).join(' · ')}
                </CheckRow>
                {going && c.items.length > 0 && (
                  <Button variant="secondary" onClick={() => setEquipping(c.id)}>
                    Itens que leva: {takenItems(c.equipped, c.items, slotOf, c.level).length} de {c.items.length}
                  </Button>
                )}
              </div>
            )
          })}
          {heroes.length > MAX_HEROES && <p className="text-support">No máximo {MAX_HEROES} heróis por cenário.</p>}
        </Panel>
      ) : (
        <Panel className="flex flex-col gap-3">
          <h2 className="text-strong font-bold">Heróis</h2>
          {drafts.length === 0 && <p className="text-body text-ink-soft">Nenhum herói ainda.</p>}
          {drafts.map((hero, index) => hero.borrowed ? (
            <div key={index} className="flex items-center gap-2 rounded-base bg-ground py-2 pr-1 pl-3">
              <p className="min-w-0 flex-1">
                <span className="block text-strong font-bold break-words">{hero.name}</span>
                <span className="block text-support text-ink-soft">{borrowedLine(hero.borrowed)}</span>
                <span className="block text-support break-words text-ink-soft">De {hero.borrowed.campaignName}</span>
              </p>
              <IconButton aria-label={`Tirar ${hero.name}`} className="text-ink-soft" onClick={() => setDrafts((list) => list.filter((_, i) => i !== index))}>
                <TrashIcon />
              </IconButton>
            </div>
          ) : (
            <div key={index} className="flex flex-col gap-2 rounded-base bg-ground p-3">
              <div className="flex items-end gap-2">
                <label className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="text-support text-ink-soft">{classes.find((c) => c.name === hero.classId)?.label ?? hero.classId}: nome</span>
                  <input
                    value={hero.name}
                    onChange={(event) => updateHero(index, { name: event.target.value })}
                    className="min-h-touch w-full rounded-base border-2 border-outline bg-sunken px-3 text-body text-ink"
                  />
                </label>
                <IconButton aria-label={`Tirar ${hero.name || 'herói'}`} className="text-ink-soft" onClick={() => setDrafts((list) => list.filter((_, i) => i !== index))}>
                  <TrashIcon />
                </IconButton>
              </div>
              <Stepper label="Nível" value={hero.level} min={1} max={9} onChange={(value) => updateHero(index, { level: value })} />
            </div>
          ))}
          {drafts.length < MAX_HEROES && (
            <div className="flex flex-col gap-2">
              {hasCharacters && (
                <Button tone="ink" onClick={() => setBorrowing(true)}>
                  Usar personagem das campanhas
                </Button>
              )}
              <p className="text-support text-ink-soft">{hasCharacters ? 'Ou um herói novo, pela classe:' : 'Adicionar herói, pela classe:'}</p>
              <div className="grid grid-cols-2 gap-2">
                {classes
                  .filter((c) => !drafts.some((h) => h.classId === c.name))
                  .map((c) => (
                    <Button key={c.name} variant="secondary" onClick={() => addHero(c.name)}>
                      {c.label}
                    </Button>
                  ))}
              </div>
            </div>
          )}
        </Panel>
      )}

      {(waiting.length > 0 || blessed.length > 0) && (
        <Panel className="flex flex-col gap-2">
          <h2 className="text-strong font-bold">Vale neste cenário</h2>
          {waiting.map(({ contentId, applied }) => {
            const card = eventTitle(splitOption(contentId).eventId)
            return (
              <div key={contentId} className="flex flex-col gap-1">
                <h3 className="text-support text-ink-soft">
                  {card.title} {card.number}
                </h3>
                {applied &&
                  nextLines(applied.next).map((line) => (
                    <p key={line} className="text-body">
                      {line}
                    </p>
                  ))}
              </div>
            )
          })}
          {blessed.length > 0 && (
            <div className="flex flex-col gap-1">
              <h3 className="text-support text-ink-soft">Doação ao santuário</h3>
              {blessed.map((c) => (
                <p key={c.id} className="text-body">
                  {blessingLine(c.name, c.blessings ?? 0)}
                </p>
              ))}
            </div>
          )}
          {waiting.some(({ applied }) => applied && appliesToHeroes(applied.next)) && (
            <Toggle label="Já pôr dano e condições nos heróis" checked={withEvents} onChange={setWithEvents} />
          )}
        </Panel>
      )}

      <Panel className="flex flex-col gap-3">
        <h2 className="text-strong font-bold">Dificuldade</h2>
        <Segmented
          label="Dificuldade"
          columns={2}
          options={DIFFICULTIES.map((d) => ({ value: d, label: DIFFICULTY_LABELS[d] }))}
          value={difficulty}
          onChange={(value) => {
            setDifficulty(value)
            setLevelOverride(undefined)
          }}
          optionClassName="bg-ground text-ink"
        />
        <Toggle label="Solo" checked={solo} onChange={setSolo} />
        <Stepper
          label="Nível do cenário"
          value={level}
          min={MIN_LEVEL}
          max={MAX_LEVEL}
          onChange={setLevelOverride}
          note={levelOverride === undefined ? 'Calculado pelos heróis e pela dificuldade.' : `Ajustado. O calculado é ${recommended}.`}
        />
      </Panel>

      <Panel className="flex flex-col gap-3">
        <h2 className="text-strong font-bold">Modo do combate</h2>
        <Segmented label="Modo do combate" options={MODE_OPTIONS} value={mode} onChange={setMode} optionClassName="bg-ground text-ink" />
        <p className="text-support text-ink-soft">{MODE_HINTS[mode]}</p>
      </Panel>

      <div className="mt-auto pt-2">
        <Button main disabled={!ready} onClick={() => build()}>
          {heroes.length === 0 ? 'Adicione um herói' : campaignId ? `Começar o cenário ${scenarioId}` : 'Começar combate avulso'}
        </Button>
      </div>

      {equipped && <EquipSheet character={equipped} gate={gate} onClose={() => setEquipping(undefined)} />}
      {borrowing && (
        <BorrowHero
          taken={drafts}
          full={drafts.length >= MAX_HEROES}
          onPick={(h) => setDrafts((list) => [...list, { characterId: h.characterId, classId: h.classId, name: h.name, level: h.level, items: h.items, borrowed: h }])}
          onClose={() => setBorrowing(false)}
        />
      )}
      {asking === 'scenario' && (
        <ScenarioPicker
          options={scenarios}
          chosen={scenarioId}
          onPick={(id) => {
            setScenarioId(id)
            setNotice(undefined)
            setAsking(undefined)
          }}
          onNumber={() => setAsking('number')}
          onClose={() => setAsking(undefined)}
        />
      )}
      {asking === 'number' && (
        <NumberPad title="Liberar cenário" maxDigits={3} confirmLabel={(n) => `Cenário ${n}`} onClose={() => setAsking(undefined)} onConfirm={pickNumber} />
      )}
      {typeof asking === 'object' && (
        <Sheet title={`Cenário ${asking.reveal}`} onClose={() => setAsking(undefined)}>
          <p className="text-body">Liberado por outro cenário, baú ou evento? Revelar mostra o nome, as regras e as salas.</p>
          <HoldToReveal label="Segure para liberar" question={`Liberar o cenário ${asking.reveal}?`} onReveal={() => reveal(asking.reveal)} />
        </Sheet>
      )}
      {pending && (
        <AskHealth
          unknown={pending.unknown}
          onClose={() => setPending(undefined)}
          onDone={(entered) => {
            setPending(undefined)
            build(entered)
          }}
        />
      )}
    </Screen>
  )
}
