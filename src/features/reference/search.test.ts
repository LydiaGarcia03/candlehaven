import { describe, expect, it } from 'vitest'
import { RULES } from '../../content/rules.ts'
import { searchRules } from './search.ts'

const ids = (query: string) => searchRules(query).map((h) => h.rule.id)

describe('rule search', () => {
  it('ignores accents and capitals', () => {
    expect(ids('maldicao')[0]).toBe('curse')
    expect(ids('MALDIÇÃO')).toEqual(ids('maldicao'))
  })

  it('finds a rule while the word is still being typed', () => {
    expect(ids('ven')).toContain('poison')
  })

  it('finds rules by the names used before, and says which name matched', () => {
    expect(searchRules('desarme')[0]).toMatchObject({ rule: { id: 'disarm' }, alias: 'desarme' })
    expect(ids('trevas')).toContain('element-create')
    expect(ids('modificador de rolagem')[0]).toBe('modifier-deck')
  })

  it('puts the title before the text', () => {
    const found = searchRules('escudo')
    expect(found[0]?.rule.id).toBe('shield')
    expect(found.length).toBeGreaterThan(1)
  })

  it('needs every word', () => {
    expect(ids('descanso longo')[0]).toBe('long-rest')
    expect(ids('descanso zzz')).toEqual([])
  })

  it('finds every rule by its own title, and nothing for blanks or signs', () => {
    expect(RULES.filter((r) => !ids(r.title).includes(r.id)).map((r) => r.id)).toEqual([])
    expect(searchRules('  ')).toEqual([])
    expect(searchRules('...')).toEqual([])
  })
})
