import { changeHp, damage, isDefeated, type Figure } from '../../rules/combat.ts'
import { useCombat } from './combat-context.ts'
import { figureName } from './content.ts'
import { useHpBuzz } from './device.ts'

/** One tap of health on a figure. Quick taps on the same monster are one step for Desfazer. */
export function useTapHp() {
  const { act, gate } = useCombat()
  const buzz = useHpBuzz()
  return (figure: Figure, delta: -1 | 1) => {
    const { key } = figure
    const name = figureName(gate, figure)
    buzz()
    act(
      (before, after) => {
        const was = before.figures.find((f) => f.key === key)?.hp ?? 0
        const now = after.figures.find((f) => f.key === key)
        const change = (now?.hp ?? 0) - was
        const sign = change > 0 ? '+' : change < 0 ? '−' : ''
        return `${name}: ${sign}${Math.abs(change)} de vida${!now || isDefeated(now) ? ', derrotado' : ''}`
      },
      (s) => (delta < 0 ? damage(s, key, 1) : changeHp(s, key, 1)),
      figure.kind === 'monster' ? `hp:${key}` : undefined,
    )
  }
}
