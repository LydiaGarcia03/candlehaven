import { describe, expect, it } from 'vitest'
import { resolveAttack, stanceFrom, type ModifierCard } from './attack.ts'

const n = (value: number): ModifierCard => ({ value })
const roll = (value: number): ModifierCard => ({ value, rolling: true })
const DOUBLE: ModifierCard = { value: 'double' }
const NULL: ModifierCard = { value: 'null' }

describe('attack (docs/regras.md)', () => {
  it('base + bonus + poison, then the card, then the shield', () => {
    const r = resolveAttack({ base: 2, bonus: 1, targetPoisoned: true, cards: [n(1)], shield: 1 })
    expect(r.damage).toBe(4)
    expect(r.steps).toEqual(['2 base', '+1 bônus', '+1 veneno', '+1 carta', '−1 escudo'])
  })

  it('2x doubles the value with the bonuses: attack 3 + 2 with 2x is 10', () => {
    expect(resolveAttack({ base: 3, bonus: 2, cards: [DOUBLE] }).damage).toBe(10)
  })

  it('null deals no damage', () => {
    expect(resolveAttack({ base: 5, targetPoisoned: true, cards: [NULL] }).damage).toBe(0)
  })

  it('damage never goes below 0; pierce ignores shield up to its value, without extra damage', () => {
    expect(resolveAttack({ base: 1, cards: [n(-2)] }).damage).toBe(0)
    expect(resolveAttack({ base: 3, cards: [n(0)], shield: 2, pierce: 1 }).damage).toBe(2)
    expect(resolveAttack({ base: 3, cards: [n(0)], shield: 1, pierce: 3 }).damage).toBe(3)
  })

  it('rolling cards keep the draw going and add up, before a 2x', () => {
    expect(resolveAttack({ base: 2, cards: [roll(1)] }).needsCards).toBe(true)
    expect(resolveAttack({ base: 2, cards: [roll(1), roll(1), n(1)] }).damage).toBe(5)
    expect(resolveAttack({ base: 2, cards: [roll(1), DOUBLE] }).damage).toBe(6)
  })

  it('advantage: the better of two; a rolling card adds to the other', () => {
    expect(resolveAttack({ base: 2, stance: 'advantage', cards: [n(-1)] }).needsCards).toBe(true)
    expect(resolveAttack({ base: 2, stance: 'advantage', cards: [n(-1), n(1)] })).toMatchObject({ damage: 3, used: [1] })
    expect(resolveAttack({ base: 2, stance: 'advantage', cards: [n(1), DOUBLE] }).damage).toBe(4)
    expect(resolveAttack({ base: 2, stance: 'advantage', cards: [NULL, DOUBLE] }).damage).toBe(4)
    expect(resolveAttack({ base: 2, stance: 'advantage', cards: [roll(1), n(-1)] }).damage).toBe(2)
    expect(resolveAttack({ base: 2, stance: 'advantage', cards: [roll(1), roll(2), n(1)] }).damage).toBe(6)
  })

  it('advantage tie: the first card drawn', () => {
    expect(resolveAttack({ base: 2, stance: 'advantage', cards: [n(0), n(0)] }).used).toEqual([0])
  })

  it('disadvantage: the worse of two; rolling cards are ignored', () => {
    expect(resolveAttack({ base: 2, stance: 'disadvantage', cards: [NULL, DOUBLE] }).damage).toBe(0)
    expect(resolveAttack({ base: 2, stance: 'disadvantage', cards: [n(1), n(-1)] }).damage).toBe(1)
    expect(resolveAttack({ base: 2, stance: 'disadvantage', cards: [roll(2), n(1)] }).damage).toBe(3)
    expect(resolveAttack({ base: 2, stance: 'disadvantage', cards: [roll(2), roll(1)] }).needsCards).toBe(true)
    expect(resolveAttack({ base: 2, stance: 'disadvantage', cards: [roll(2), roll(1), n(-1)] }).damage).toBe(1)
  })

  it('strengthen gives advantage, muddle disadvantage, both cancel', () => {
    expect(stanceFrom([{ id: 'strengthen', turnEndsLeft: 1 }])).toBe('advantage')
    expect(stanceFrom([{ id: 'muddle', turnEndsLeft: 1 }])).toBe('disadvantage')
    expect(stanceFrom([{ id: 'muddle' }, { id: 'strengthen' }])).toBe('normal')
    expect(stanceFrom([])).toBe('normal')
  })
})
