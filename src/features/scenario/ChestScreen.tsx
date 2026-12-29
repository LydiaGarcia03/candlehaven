import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import { act, currentRun } from '../../db/runs.ts'
import type { RunRow } from '../../db/database.ts'
import type { ChestReward } from '../../data/schema.ts'
import { CONDITION_LABELS } from '../../content/glossary.ts'
import { rewardIds } from '../../rules/chest-rewards.ts'
import { addReveal, applyChest, damage, heroes, setCondition, type CombatState, type RevealRefState } from '../../rules/combat.ts'
import { BackLink } from '../../ui/BackLink.tsx'
import { Button } from '../../ui/Button.tsx'
import { buttonClasses } from '../../ui/buttonClasses.ts'
import { ChestArt, ClosedChest } from '../../ui/ChestArt.tsx'
import { HeroPanel } from '../../ui/Panel.tsx'
import { Segmented } from '../../ui/Segmented.tsx'
import { useFollowing } from '../share/following.ts'
import { chestLines } from './chest-text.ts'
import { useRunGate } from './content.ts'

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
  const gate = useRunGate(run)
  const following = useFollowing(run.campaignId)
  const party = heroes(state)
  const [heroKey, setHeroKey] = useState(party[0]?.key ?? '')
  if (!gate) return null
  const chest = gate.chest(chestId)
  if (following && chest.locked) return <Navigate to="/combate" replace />
  const applied = state.appliedChests.includes(chestId)
  const save = (label: string, change: (s: CombatState) => CombatState) => void act(run.id, label, change)

  return (
    <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-4 px-screen pt-4 pb-4">
      <BackLink to="/combate" label="Voltar ao combate" />

      {chest.locked ? (
        <ClosedChest id={chestId} onOpen={() => save(`Abrimos o baú ${chestId}`, (s) => addReveal(s, 'chest', chestId))} />
      ) : (
        <>
          <ChestArt state="open" className="max-w-[150px]" />
          <h1 className="text-center font-display text-reveal font-medium">Baú {chestId}</h1>
          <HeroPanel className="flex flex-col gap-2">
            <h2 className="text-strong font-bold">Conteúdo</h2>
            <ul className="flex flex-col gap-1 text-body">
              {chestLines(chest.content).map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </HeroPanel>
          {applied ? (
            <p className="text-body">{following ? 'Já aplicado ao combate.' : 'Já aplicado. Desfaça no combate se foi para o herói errado.'}</p>
          ) : following ? (
            <p className="text-body">A mesa ainda vai dizer quem abriu.</p>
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

/** Applies what the table can apply now: gold, XP, damage and conditions to the hero; items and scenarios discovered. */
function applyRewards(state: CombatState, chestId: string, heroKey: string, rewards: readonly ChestReward[]): CombatState {
  let gold = 0
  let xp = 0
  const reveals: RevealRefState[] = []
  let next = state
  for (const r of rewards) {
    if (r.type === 'gold') gold += Number(r.value ?? 0)
    else if (r.type === 'experience') xp += Number(r.value ?? 0)
    else if (r.type === 'item' || r.type === 'itemDesign') reveals.push(...rewardIds(r.value).map((id) => ({ kind: 'item', id })))
    else if (r.type === 'scenario') reveals.push(...rewardIds(r.value).map((id) => ({ kind: 'scenario', id })))
    else if (r.type === 'damage') next = damage(next, heroKey, Number(r.value ?? 0))
    else if (r.type === 'condition' && r.value && r.value in CONDITION_LABELS) {
      next = setCondition(next, heroKey, r.value as keyof typeof CONDITION_LABELS, true)
    }
  }
  return applyChest(next, chestId, heroKey, { gold, xp, reveals })
}
