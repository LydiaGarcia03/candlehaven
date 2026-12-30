import type { CharacterSnapshot } from '../../db/database.ts'
import { canLevelUp } from '../../rules/campaign.ts'

export interface CharacterChange {
  id: string
  line: string
  /** Items sold at once, by name. */
  sold: string[]
  /** The level the XP now reaches, when it does. */
  levelUp: number | undefined
}

/** What an ending or an event changed on each character, one line each. Who did not change is left out. */
export function characterChanges(
  { before, after, sold }: { before: readonly CharacterSnapshot[]; after: readonly CharacterSnapshot[]; sold: readonly { characterId: string; item: string }[] },
  itemLabel: (id: string) => string,
): CharacterChange[] {
  return after.flatMap((now) => {
    const was = before.find((b) => b.id === now.id)
    if (!was) return []
    const marks = now.checkmarks - was.checkmarks
    const changes = [
      now.xp !== was.xp && `${was.xp} → ${now.xp} XP`,
      now.gold !== was.gold && `${was.gold} → ${now.gold} de ouro`,
      marks !== 0 && `${marks < 0 ? '−' : ''}${Math.abs(marks)} ${Math.abs(marks) === 1 ? 'marca' : 'marcas'}`,
      ...now.items.filter((id) => !was.items.includes(id)).map(itemLabel),
      ...was.items.filter((id) => !now.items.includes(id)).map((id) => `entregou ${itemLabel(id)}`),
    ].filter(Boolean)
    if (changes.length === 0) return []
    return [
      {
        id: now.id,
        line: changes.join(', '),
        sold: sold.filter((s) => s.characterId === now.id).map((s) => itemLabel(s.item)),
        levelUp: canLevelUp(now.level, now.xp) ? now.level + 1 : undefined,
      },
    ]
  })
}
