import { useState } from 'react'
import { monsterKey, standeesInUse, summonMonster, type MonsterFigure } from '../../rules/combat.ts'
import { nextStandees, type MonsterSummon } from '../../rules/monsters.ts'
import { Button } from '../../ui/Button.tsx'
import { Segmented } from '../../ui/Segmented.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { useCombat } from './combat-context.ts'
import { figureName, monsterLabel, rankLabel, standeesInBox, statsFor } from './content.ts'
import { MonsterStatsStrip } from './MonsterStatsStrip.tsx'

/**
 * A monster summoned by another: who, normal or elite, and the standee drawn. All of it comes filled in from the game
 * data, so most times one tap is enough. `summons`: at least one.
 */
export function SummonMonster({ summoner, summons, onClose, onDone }: { summoner: MonsterFigure; summons: readonly MonsterSummon[]; onClose: () => void; onDone: (key: string) => void }) {
  const { act, gate, state, monsterContext } = useCombat()
  const [summon, setSummon] = useState(summons[0]!)
  const [rank, setRank] = useState(summon.rank)
  const [picked, setPicked] = useState<number>()

  const { monsterId, sharesHealth } = summon
  const name = monsterLabel(gate, monsterId)
  const inBox = standeesInBox(gate, monsterId)
  const inUse = standeesInUse(state, monsterId)
  const standee = picked !== undefined && !inUse.includes(picked) ? picked : nextStandees(inUse, 1, inBox)[0]
  const stats = statsFor(gate, monsterId, rank, monsterContext)
  const maxHp = stats?.health

  const place = () => {
    if (standee === undefined || maxHp === undefined) return
    act(`${figureName(gate, summoner)}: invocou ${name}, ${rankLabel(rank).toLowerCase()} ${standee}`, (s) =>
      summonMonster(s, { monsterId, rank, adjustment: '', maxHp, standees: inBox }, standee, sharesHealth ? summoner.hp : maxHp),
    )
    onDone(monsterKey(monsterId, standee))
  }

  return (
    <Sheet
      title="Invocar"
      subtitle={<span className="text-ink-soft">{figureName(gate, summoner)}</span>}
      onClose={onClose}
      footer={
        <Button main disabled={standee === undefined || maxHp === undefined} onClick={place}>
          Colocar em jogo
        </Button>
      }
    >
      {summons.length > 1 ? (
        <Segmented
          label="Quem foi invocado"
          columns={1}
          options={summons.map((s) => ({ value: s.monsterId, label: monsterLabel(gate, s.monsterId) }))}
          value={monsterId}
          onChange={(id) => {
            const next = summons.find((s) => s.monsterId === id)
            if (!next) return
            setSummon(next)
            setRank(next.rank)
            setPicked(undefined)
          }}
          optionClassName="bg-ground text-ink text-left"
        />
      ) : (
        <h3 className="font-display text-hero-name font-bold break-words">{name}</h3>
      )}
      {stats && <MonsterStatsStrip stats={stats} />}
      <Segmented
        label="Normal ou elite"
        options={(['normal', 'elite'] as const).map((r) => ({ value: r, label: rankLabel(r) }))}
        value={rank}
        onChange={setRank}
        optionClassName="bg-ground text-ink"
      />
      {standee === undefined ? (
        <p className="text-body">Todas as miniaturas já estão em jogo: a invocação falha.</p>
      ) : (
        <>
          <h3 className="text-strong font-bold">Qual miniatura saiu?</h3>
          <Segmented
            label="Qual miniatura saiu?"
            columns={5}
            options={Array.from({ length: inBox }, (_, i) => i + 1).map((n) => ({ value: String(n), label: n, disabled: inUse.includes(n) }))}
            value={String(standee)}
            onChange={(n) => setPicked(Number(n))}
            optionClassName="bg-ground text-ink font-display text-name tabular-nums"
          />
          <p className="text-support text-ink-soft">
            {sharesHealth && maxHp !== undefined && `Entra com ${Math.min(summoner.hp, maxHp)} de vida, como quem invocou. `}
            Não age nesta rodada e não deixa moeda.
          </p>
        </>
      )}
    </Sheet>
  )
}
