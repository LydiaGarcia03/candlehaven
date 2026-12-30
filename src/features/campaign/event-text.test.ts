import { describe, expect, it } from 'vitest'
import { loadGameData, openGate } from '../../reveal/index.ts'
import { NO_EVENT_CHOICES, NO_NEXT, resolveEvent, type EventEffect, type EventMember } from '../../rules/events.ts'
import { conditionText, effectLine, eventIdOf, eventTitle, nextLines, tableLines } from './event-text.ts'

describe('every card of the game can be read', () => {
  // Failures name only the card's number and the kind of effect, never its text.
  it('no condition, effect or consequence is left without words', async () => {
    const data = await loadGameData()
    const gate = await openGate({
      reveals: data.events.flatMap((e) => e.options.map((o) => ({ kind: 'eventOutcome' as const, id: `${e.type}-${e.cardId}-${o.label}` }))),
      completedScenarios: [],
      prosperity: 1,
    })
    const everyItem = data.items.map((i) => String(i.id))
    const unread: string[] = []
    for (const e of data.events) {
      const id = `${e.type}-${e.cardId}`
      const card = gate.event(id)
      if (card.locked) throw new Error(id)
      if (eventIdOf(e.type, Number(e.cardId)) !== id) unread.push(`${id}: number`)
      for (const o of card.content.options) {
        if (o.outcome.locked) throw new Error(id)
        o.outcome.content.forEach((view) => {
          // Alone and without the condition, so every outcome is reached.
          const classId = view.condition?.type === 'character' ? String(view.condition.values?.[0]) : 'brute'
          const party: EventMember[] = [{ id: 'x', classId, gold: 500, checkmarks: 2, items: everyItem }]
          if (view.condition && !conditionText(view.condition, true, gate, party, view.items)) unread.push(`${id}: ${view.condition.type}`)
          const { effects, plan } = resolveEvent([[{ ...view, condition: undefined }]], party, 0, { ...NO_EVENT_CHOICES, pick: { '0-0-0': 0, '0-0-1': 0 } })
          const alone = (f: EventEffect) => resolveEvent([[{ effects: [f], returnToDeck: false, removeFromDeck: true }]], party, 0, NO_EVENT_CHOICES).plan
          for (const f of effects) {
            const shown = effectLine(f, [view]) ?? nextLines(alone(f).next)[0] ?? (alone(f).table.events.length + alone(f).table.randomDesigns > 0 ? 'table' : undefined)
            if (!shown && !['noEffect', 'outcome'].includes(f.type)) unread.push(`${id}: ${f.type}`)
          }
          if (tableLines(plan.table, id).length === 0) unread.push(`${id}: table`)
        })
      }
    }
    expect(unread).toEqual([])
  })
})

it('writes numbers and lists as people say them', () => {
  expect(eventTitle('road-07')).toEqual({ title: 'Evento de estrada', number: '7' })
  expect(nextLines({ ...NO_NEXT, conditions: ['curse', 'poison', 'curse', 'wound'], discard: 1 })).toEqual([
    'Cada um começa com Veneno e Ferimento',
    'Cada um põe 2 cartas de Maldição no baralho de modificadores',
    'Cada um começa com 1 carta descartada',
  ])
  expect(tableLines({ events: [{ type: 'city', card: '09' }], randomDesigns: 0, card: 'return' }, 'road-07')).toEqual([
    'Ponham o evento da cidade 9 no baralho e embaralhem.',
    'Devolvam esta carta ao fundo do baralho da estrada, sem embaralhar.',
  ])
})

it('a class that is not in the party is never named, nor hinted by its symbol', async () => {
  const gate = await openGate({ reveals: [], completedScenarios: [], prosperity: 1 })
  const party: EventMember[] = [{ id: 'x', classId: 'brute', gold: 0, checkmarks: 0, items: [] }]
  const condition = { type: 'character', values: ['made-up-class', 'brute'] }
  expect(conditionText(condition, true, gate, party, [])).toBe('Vale por ter Bruto no grupo')
  expect(conditionText({ ...condition, values: ['made-up-class'] }, false, gate, party, [])).toBe('Pede uma classe que não está no grupo')
})
