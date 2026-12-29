import { describe, expect, it } from 'vitest'
import { CONDITION_LABELS } from './glossary.ts'
import { RULE_TOPICS, RULES } from './rules.ts'

const ids = new Set(RULES.map((r) => r.id))

describe('quick rules', () => {
  it('has unique IDs and titles', () => {
    expect(ids.size).toBe(RULES.length)
    expect(new Set(RULES.map((r) => r.title)).size).toBe(RULES.length)
  })

  it('has rules in every topic, and every "see also" leads somewhere else', () => {
    expect(RULE_TOPICS.filter((t) => !RULES.some((r) => r.topic === t.id))).toEqual([])
    const broken = RULES.flatMap((r) => (r.seeAlso ?? []).filter((id) => !ids.has(id) || id === r.id).map((id) => `${r.id} → ${id}`))
    expect(broken).toEqual([])
  })

  it('explains every condition, with the glossary name', () => {
    for (const [id, label] of Object.entries(CONDITION_LABELS)) {
      expect(RULES.find((r) => r.condition === id)?.title).toBe(label)
    }
  })

  it('points to a page of the rulebook and stays short', () => {
    expect(RULES.filter((r) => r.page < 1 || r.page > 52).map((r) => r.id)).toEqual([])
    expect(RULES.filter((r) => r.short.length > 50).map((r) => r.id)).toEqual([])
    expect(RULES.filter((r) => r.body.some((b) => b.text.length > 200)).map((r) => r.id)).toEqual([])
  })

  it('keeps the names used before as search words', () => {
    const aliases = new Set(RULES.flatMap((r) => r.aliases ?? []))
    const before = ['desarme', 'confusão', 'fortalecimento', 'amaldiçoado', 'abençoado', 'retaliação', 'água', 'trevas', 'diminuindo', 'privilégio', 'modificador de rolagem']
    expect(before.filter((word) => !aliases.has(word))).toEqual([])
  })
})
