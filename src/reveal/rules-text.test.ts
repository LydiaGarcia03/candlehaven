import { describe, expect, it } from 'vitest'
import { RULES } from '../content/rules.ts'
import { loadGameData, NO_DISCOVERIES, openGate } from './index.ts'

/** The quick rules are open to everyone, so they may not name anything a new campaign has not discovered. */
describe('quick rules against the real data', async () => {
  const data = await loadGameData()
  const gate = await openGate(NO_DISCOVERIES)
  const text = RULES.flatMap((r) => [r.title, r.short, ...(r.aliases ?? []), ...r.body.flatMap((b) => [b.lead ?? '', b.text])])
    .join('\n')
    .toLowerCase()

  /** IDs only, so a failure never prints game content. */
  const named = (entries: [id: string, key: string][]) =>
    entries
      .filter(([, key]) => {
        const name = data.labels[key]?.toLowerCase()
        if (!name || name.length < 4) return false
        const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        return new RegExp(`(?<!\\p{L})${escaped}(?!\\p{L})`, 'u').test(text)
      })
      .map(([id]) => id)

  it('names no locked class, monster, scenario or item', () => {
    expect(named(data.classes.filter((c) => gate.class(c.name).locked).map((c) => [c.name, `data.character.gh.${c.name}`]))).toEqual([])
    expect(named(data.monsters.filter((m) => gate.monster(m.name).locked).map((m) => [m.name, `data.monster.${m.name}`]))).toEqual([])
    expect(named(data.scenarios.filter((s) => gate.scenario(s.id).locked).map((s) => [s.id, `data.scenario.title.gh.${s.id}`]))).toEqual([])
    expect(named(data.items.filter((i) => gate.item(i.id).locked).map((i) => [String(i.id), `data.items.gh-${i.id}`]))).toEqual([])
  })
})
