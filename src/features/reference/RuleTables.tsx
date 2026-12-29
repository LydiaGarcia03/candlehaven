import type { RuleTable } from '../../content/rules.ts'
import { MAX_CHARACTER_LEVEL, MAX_REPUTATION, prosperityMarks, reputationPriceChange, xpForLevel } from '../../rules/campaign.ts'
import { levelEffects, MAX_LEVEL } from '../../rules/scenario-level.ts'

interface TableData {
  head: string[]
  rows: (string | number)[][]
}

const signed = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0')
const levels = Array.from({ length: MAX_CHARACTER_LEVEL }, (_, i) => i + 1)

/** Reputation steps with the same price: [0, 2], [3, 6]… */
function reputationSteps(): [from: number, to: number][] {
  const steps: [number, number][] = []
  for (let n = 0; n <= MAX_REPUTATION; n++) {
    const last = steps.at(-1)
    if (last && reputationPriceChange(last[0]) === reputationPriceChange(n)) last[1] = n
    else steps.push([n, n])
  }
  return steps
}

/** Every number comes from src/rules/, the same the app uses to calculate. */
const TABLES: Record<RuleTable, () => TableData> = {
  scenarioLevel: () => ({
    head: ['Nível', 'Ouro por moeda', 'Dano da armadilha', 'XP da vitória'],
    rows: Array.from({ length: MAX_LEVEL + 1 }, (_, level) => {
      const e = levelEffects(level)
      return [level, e.goldPerCoin, e.trapDamage, e.bonusXp]
    }),
  }),
  characterLevel: () => ({ head: ['Nível', 'XP total'], rows: levels.map((l) => [l, xpForLevel(l)]) }),
  prosperity: () => ({ head: ['Prosperidade', 'Marcas no total'], rows: levels.map((l) => [l, prosperityMarks(l)]) }),
  reputation: () => ({
    head: ['Reputação', 'Se positiva', 'Se negativa'],
    rows: reputationSteps().map(([from, to]) => [`${from} a ${to}`, signed(reputationPriceChange(from)), signed(-reputationPriceChange(from))]),
  }),
}

/** `current`: the first cell of the row that applies now, highlighted. */
export function RuleTableView({ table, title, current }: { table: RuleTable; title: string; current?: number }) {
  const { head, rows } = TABLES[table]()
  return (
    <table className="w-full border-collapse text-center tabular-nums">
      <caption className="sr-only">{title}</caption>
      <thead>
        <tr>
          {head.map((h) => (
            <th key={h} scope="col" className="px-1 pb-2 align-bottom text-support font-bold text-ink-soft">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="text-body">
        {rows.map(([first, ...rest]) => {
          const on = first === current
          return (
            <tr key={first} aria-current={on || undefined} className={on ? 'bg-ink font-bold text-on-accent' : 'border-t border-line'}>
              <th scope="row" className="py-1.5 font-bold">
                {first}
              </th>
              {rest.map((cell, i) => (
                <td key={head[i + 1]}>{cell}</td>
              ))}
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
