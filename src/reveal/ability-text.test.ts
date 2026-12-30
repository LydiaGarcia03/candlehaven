import { describe, expect, it } from 'vitest'
import { cardHalf } from '../features/character/card-text.ts'
import { loadGameData, openGate } from './index.ts'

const MISSING_IN_SOURCE = [398, 229, 477, 478, 498]

/** Every card of the box can be written out. Failures list card IDs only, never game content. */
describe('ability cards against the real data', async () => {
  const data = await loadGameData()
  const gate = await openGate({ reveals: data.classes.map((c) => ({ kind: 'class' as const, id: c.name })), completedScenarios: [], prosperity: 1 })
  const cards = data.classes.flatMap((c) => {
    const view = gate.class(c.name)
    return view.locked ? [] : view.content.abilities
  })
  const failing = (bad: (text: string, kind: string) => boolean) =>
    cards.filter((c) => (['top', 'bottom'] as const).some((half) => cardHalf(c, half).lines.some((l) => l.kind !== 'area' && bad(l.text, l.kind)))).map((c) => c.cardId)

  it('leaves no markup, missing value or untranslated term', () => {
    expect(cards.length).toBeGreaterThan(400)
    expect(failing((t) => /%|undefined|NaN|\[object|<|\bdata\.|\bgame\./.test(t))).toEqual([])
    expect(failing((t) => /\b(attack|move|range|heal|target|enemy|enemies|ally|allies|valueSign|recover|slot)\b/i.test(t))).toEqual([])
    expect(failing((t, kind) => kind !== 'text' && /, ,|^,|,$|:$|\s,/.test(t))).toEqual([])
  })

  it('says which cards miss a text in the source, and has something to say on every half', () => {
    expect(failing((t) => t.includes('não está nos dados'))).toEqual(MISSING_IN_SOURCE)
    expect(cards.filter((c) => cardHalf(c, 'top').lines.length === 0 || cardHalf(c, 'bottom').lines.length === 0).map((c) => c.cardId)).toEqual([])
    expect(cards.filter((c) => cardHalf(c, 'top').summary === 'Veja a carta' || cardHalf(c, 'bottom').summary === 'Veja a carta').map((c) => c.cardId).filter((id) => !MISSING_IN_SOURCE.includes(id))).toEqual([])
  })

  it('finds a card by its ID, which is unique', () => {
    expect(new Set(cards.map((c) => c.cardId)).size).toBe(cards.length)
  })
})
