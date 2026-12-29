/** What the character screens need from the class data, always through the reveal gate. */
import type { AbilityCardView, ClassView, Gate } from '../../reveal/index.ts'

export function className(gate: Gate, classId: string): string {
  const c = gate.class(classId)
  return c.locked ? classId : c.content.label
}

export function classView(gate: Gate, classId: string): ClassView | undefined {
  const c = gate.class(classId)
  return c.locked ? undefined : c.content
}

export function maxHp(view: ClassView, level: number): number | undefined {
  return view.stats.find((s) => s.level === level)?.health
}

export function cardLevel(card: AbilityCardView): string {
  return card.level === 'X' ? 'X' : String(card.level)
}
