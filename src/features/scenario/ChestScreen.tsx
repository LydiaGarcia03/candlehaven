import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import { act, currentRun } from '../../db/runs.ts'
import type { RunRow } from '../../db/database.ts'
import type { ChestReward } from '../../data/schema.ts'
import { CONDITION_LABELS } from '../../content/glossary.ts'
import type { Gate } from '../../reveal/index.ts'
import { addReveal, applyChest, damage, heroes, setCondition, type CombatState, type RevealRefState } from '../../rules/combat.ts'
import { Button } from '../../ui/Button.tsx'
import { buttonClasses } from '../../ui/buttonClasses.ts'
import { HoldToReveal } from '../../ui/HoldToReveal.tsx'
import { renderMarkup } from '../../ui/markup.ts'
import { HeroPanel } from '../../ui/Panel.tsx'
import { Segmented } from '../../ui/Segmented.tsx'
import { runDiscoveries, useGate } from './content.ts'

const LOADING = 'loading'

/** "Baú 7, fechado" until held open; then its content and the button to apply it to whoever looted it. */
export function ChestScreen() {
  const { id = '' } = useParams()
  const run = useLiveQuery(async () => (await currentRun()) ?? null, [], LOADING)
  if (run === LOADING) return null
  if (run === null || run.state.phase === 'ended') {
    return (
      <div className="mx-auto flex w-full max-w-[480px] flex-col gap-3 px-screen pt-4">
        <p className="text-body">Nenhum combate em andamento.</p>
        <Link to="/combate" className={buttonClasses()}>
          Ir para o combate
        </Link>
      </div>
    )
  }
  return <Chest run={run} chestId={id} />
}

function Chest({ run, chestId }: { run: RunRow; chestId: string }) {
  const state = run.state
  const gate = useGate(useMemo(() => runDiscoveries(state.reveals), [state.reveals]))
  const party = heroes(state)
  const [heroKey, setHeroKey] = useState(party[0]?.key ?? '')
  if (!gate) return null
  const chest = gate.chest(chestId)
  const applied = state.appliedChests.includes(chestId)
  const save = (label: string, change: (s: CombatState) => CombatState) => void act(run.id, label, change)

  return (
    <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-4 px-screen pt-4 pb-4">
      <Link to="/combate" className={`${buttonClasses({ variant: 'text' })} self-start`}>
        Voltar ao combate
      </Link>

      {chest.locked ? (
        <>
          <ChestArt />
          <div className="flex flex-col items-center gap-2 text-center">
            <h1 className="font-display text-reveal font-medium">Baú {chestId}</h1>
            <p className="text-body text-ink-soft">Fechado. O conteúdo aparece quando alguém terminar o turno em cima dele ou saquear.</p>
          </div>
          <div className="mt-auto">
            <HoldToReveal
              label="Segure para abrir"
              question={`Abrir o baú ${chestId}?`}
              onReveal={() => save(`Abrimos o baú ${chestId}`, (s) => addReveal(s, 'chest', chestId))}
            />
          </div>
        </>
      ) : (
        <>
          <h1 className="font-display text-reveal font-medium">Baú {chestId}</h1>
          <HeroPanel className="flex flex-col gap-2">
            <h2 className="text-strong font-bold">Conteúdo</h2>
            <ul className="flex flex-col gap-1 text-body">
              {chest.content.rewards.map((reward, index) => (
                <li key={index}>{describeReward(reward, chest.content.text, gate)}</li>
              ))}
            </ul>
          </HeroPanel>
          {applied ? (
            <p className="text-body">Já aplicado. Desfaça no combate se foi para o herói errado.</p>
          ) : (
            <div className="mt-auto flex flex-col gap-3">
              <h2 className="text-strong font-bold">Quem abriu?</h2>
              <Segmented
                label="Quem abriu?"
                columns={2}
                options={party.map((h) => ({ value: h.key, label: h.name }))}
                value={heroKey}
                onChange={setHeroKey}
                optionClassName="bg-surface text-ink"
              />
              <Button
                main
                tone="ink"
                disabled={!heroKey}
                onClick={() => {
                  const name = party.find((h) => h.key === heroKey)?.name ?? ''
                  save(`Baú ${chestId} para ${name}`, (s) => applyRewards(s, chestId, heroKey, chest.content.rewards))
                }}
              >
                Aplicar ao combate
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  )
}

const numbers = (value: string | undefined) => (value ?? '').split('+').filter(Boolean)

/** Applies what the table can apply now: gold, XP, damage and conditions to the hero; items and scenarios discovered. */
function applyRewards(state: CombatState, chestId: string, heroKey: string, rewards: readonly ChestReward[]): CombatState {
  let gold = 0
  let xp = 0
  const reveals: RevealRefState[] = []
  let next = state
  for (const r of rewards) {
    if (r.type === 'gold') gold += Number(r.value ?? 0)
    else if (r.type === 'experience') xp += Number(r.value ?? 0)
    else if (r.type === 'item' || r.type === 'itemDesign') reveals.push(...numbers(r.value).map((id) => ({ kind: 'item', id })))
    else if (r.type === 'scenario') reveals.push(...numbers(r.value).map((id) => ({ kind: 'scenario', id })))
    else if (r.type === 'damage') next = damage(next, heroKey, Number(r.value ?? 0))
    else if (r.type === 'condition' && r.value && r.value in CONDITION_LABELS) {
      next = setCondition(next, heroKey, r.value as keyof typeof CONDITION_LABELS, true)
    }
  }
  return applyChest(next, chestId, heroKey, { gold, xp, reveals })
}

function describeReward(reward: ChestReward, text: string | undefined, gate: Gate): string {
  const value = reward.value ?? ''
  switch (reward.type) {
    case 'gold':
      return `${value} de ouro`
    case 'experience':
      return `${value} de XP`
    case 'item':
      return numbers(value).map((id) => itemName(gate, id)).join(' e ')
    case 'itemDesign':
      return `Projeto: ${numbers(value).map((id) => itemName(gate, id)).join(' e ')}`
    case 'randomItemDesign':
      return 'Projeto de item aleatório: compre do baralho de projetos'
    case 'randomScenario':
      return 'Cenário aleatório: compre do baralho de cenários'
    case 'scenario':
      return `Cenário ${value} liberado`
    case 'battleGoal':
      return `Objetivo de batalha: ${value}`
    case 'damage':
      return `Quem abriu sofre ${value} de dano`
    case 'condition':
      return `Quem abriu recebe ${(CONDITION_LABELS as Record<string, string>)[value] ?? value}`
    default:
      return text ? renderMarkup(text) : 'Veja o efeito no livro de cenários'
  }
}

/** The item's name only once applied (discovered); until then, its number. */
function itemName(gate: Gate, id: string): string {
  const item = gate.item(id)
  return item.locked ? `Item ${id}` : `Item ${id}: ${item.content.label}`
}

/** Image 2: the chest with a lit candle on top, inside two rings of candlelight. */
function ChestArt() {
  return (
    <svg viewBox="0 0 300 300" className="mx-auto w-full max-w-[300px]" aria-hidden="true">
      <circle cx="150" cy="150" r="150" fill="var(--color-surface)" />
      <circle cx="150" cy="150" r="112" fill="var(--color-glow)" />
      <circle cx="150" cy="150" r="70" fill="var(--color-glow-in)" />
      <g transform="translate(128 46)">
        <path d="M22 -28C28 -19 31 -14 31 -9a9 9 0 0 1-18 0c0-5 4-9 9-19z" fill="var(--color-accent)" transform="translate(0 30)" />
        <path d="M22 -14c3 4 4 6 4 8a4 4 0 0 1-8 0c0-2 2-4 4-8z" fill="var(--color-flame-core)" transform="translate(0 30)" />
        <rect x="11" y="33" width="22" height="64" rx="3" fill="var(--color-ink)" />
      </g>
      <rect x="46" y="140" width="208" height="120" rx="10" fill="var(--color-chest)" />
      <rect x="40" y="172" width="220" height="14" fill="var(--color-accent)" />
      <rect x="82" y="140" width="22" height="120" fill="var(--color-accent)" />
      <rect x="196" y="140" width="22" height="120" fill="var(--color-accent)" />
      <path d="M134 172h32v32l-16 12-16-12z" fill="var(--color-ink)" />
      <circle cx="150" cy="188" r="5" fill="var(--color-ground)" />
      <path d="M147 190h6l2 14h-10z" fill="var(--color-ground)" />
    </svg>
  )
}
