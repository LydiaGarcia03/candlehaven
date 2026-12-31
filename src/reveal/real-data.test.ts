import { describe, expect, it } from 'vitest'
import { killGoal } from '../rules/goal.ts'
import { monsterStats, monsterSummons, summonedIds } from '../rules/monsters.ts'
import { roomAccess } from '../rules/rooms.ts'
import { loadGameData, NO_DISCOVERIES, openGate, type Revealed } from './index.ts'

/**
 * Proof against the real data, for a brand-new campaign: nothing locked leaves src/reveal/.
 * Assertions compare IDs and counts only, so a failure never prints game content.
 */
describe('real data, new campaign', async () => {
  const data = await loadGameData()
  const gate = await openGate(NO_DISCOVERIES)

  // Everything the screens could ask for, for every ID in the data.
  const results: Revealed<unknown>[] = [
    ...gate.listScenarios(),
    ...gate.listMonsters(),
    ...gate.listClasses(),
    ...gate.listItems(),
    ...gate.listAchievements(),
    ...data.scenarios.flatMap((s) => [gate.scenario(s.id), gate.scenarioRewards(s.id)]),
    ...data.monsters.map((m) => gate.monster(m.name)),
    ...data.classes.map((c) => gate.class(c.name)),
    ...data.items.map((i) => gate.item(i.id)),
    ...data.chests.map((c) => gate.chest(c.id)),
    ...data.events.map((e) => gate.event(`${e.type}-${e.cardId}`)),
    ...data.personalQuests.map((q) => gate.personalQuest(q.cardId)),
    ...data.battleGoals.map((g) => gate.battleGoal(g.cardId)),
  ]

  /** Every string anywhere in what the gate returned. */
  const returned = new Set<string>()
  const walk = (value: unknown): void => {
    if (typeof value === 'string') returned.add(value)
    else if (Array.isArray(value)) value.forEach(walk)
    else if (value && typeof value === 'object') Object.values(value).forEach(walk)
  }
  results.forEach(walk)

  const label = (key: string) => data.labels[key]
  // Texts that are always shown (personal quests, battle goals, event fronts). A locked text identical to
  // one of these is a coincidence of words, not a leak: e.g. a quest title equal to a card name.
  const alwaysOpen = new Set(
    Object.entries(data.labels)
      .filter(([key]) => /^data\.(personalQuest|battleGoals)\./.test(key) || /^data\.events\.gh\.[^.]+\.[^.]+\.(narrative|options\.[^.]+\.narrative)$/.test(key))
      .map(([, text]) => text),
  )
  const lockedLeaks = (entries: [id: string, text: string | undefined][]) =>
    entries
      .filter(([, text]) => text !== undefined && text.length > 3 && returned.has(text) && !alwaysOpen.has(text))
      .map(([id]) => id)

  it('starts with the 6 starting classes, scenario 1 and the prosperity 1 items', () => {
    expect(gate.listClasses().filter((c) => !c.locked)).toHaveLength(6)
    expect(gate.listScenarios().map((s) => s.id)).toEqual(['1'])
    const shop = gate.listItems()
    expect(shop.length).toBeGreaterThan(0)
    expect(shop.every((i) => !i.locked && i.content.unlockProsperity === 1)).toBe(true)
  })

  it('knows the goal of every scenario but 81, whose page the book we have misses', () => {
    expect(data.scenarios.filter((s) => !data.goals[s.id]).map((s) => s.id)).toEqual(['81'])
    expect(Object.keys(data.goals).filter((id) => !data.scenarios.some((s) => s.id === id))).toEqual([])
  })

  it('the app can tell 19 goals were met: 18 with every room open, 1 once its boss came into play', () => {
    const ids = (kind: string) => data.scenarios.filter((s) => killGoal(data.goals[s.id]) === kind)
    expect(ids('all')).toHaveLength(18)
    expect(ids('revealed').map((s) => s.rooms?.filter((r) => r.monster?.some((m) => m.type === 'boss')).length)).toEqual([1])
  })

  it('17 monsters summon others, always with a card, a number of standees and a health the app knows', () => {
    const summoners = data.monsters.map((m) => ({ ...m, abilityDeck: data.monsterDecks.find((d) => d.name === m.deckName) })).filter((m) => summonedIds(m).length > 0)
    expect(summoners).toHaveLength(17)
    expect(summoners.filter((m) => [2, 3, 4].some((n) => monsterSummons(m, n).length === 0))).toHaveLength(0)
    const summoned = [...new Set(summoners.flatMap(summonedIds))].map((id) => data.monsters.find((m) => m.name === id))
    const playable = summoned.filter(
      (m) => m?.count !== undefined && [0, 1, 2, 3, 4, 5, 6, 7].every((level) => (['normal', 'elite'] as const).every((rank) => monsterStats(m, level, rank, { C: 2, L: level })?.health !== undefined)),
    )
    expect(playable).toHaveLength(summoned.length)
  })

  it('keeps the sections of the solo scenarios, which are another book, out of the campaign', () => {
    expect(data.sections.filter((s) => s.group).map((s) => s.id)).toEqual([])
  })

  it('every room of a scenario can be reached by opening doors, one after the other', () => {
    const stuck = data.scenarios.filter(({ rooms = [] }) => {
      const opened = new Set(rooms.filter((r) => r.initial).map((r) => r.roomNumber))
      for (let next: number | undefined; ; opened.add(next)) {
        next = [...roomAccess(rooms, opened)].find(([, a]) => a.state === 'ready' && a.from.length > 0)?.[0]
        if (next === undefined) return opened.size !== rooms.length
      }
    })
    expect(stuck.map((s) => s.id)).toEqual([])
  })

  it('every locked result is exactly { locked: true, id }', () => {
    const malformed = results
      .filter((r) => r.locked)
      .filter((r) => JSON.stringify(r) !== JSON.stringify({ locked: true, id: r.id }))
      .map((r) => r.id)
    expect(malformed).toEqual([])
  })

  it('every chest, scenario reward, achievement and envelope is locked', () => {
    expect(data.chests.filter((c) => !gate.chest(c.id).locked).map((c) => c.id)).toEqual([])
    expect(data.scenarios.filter((s) => !gate.scenarioRewards(s.id).locked).map((s) => s.id)).toEqual([])
    expect(gate.listAchievements()).toEqual([])
    const envelopes = data.scenarios.flatMap((s) => s.rewards?.envelopes ?? [])
    expect(envelopes.filter((e) => !gate.envelope(e).locked)).toEqual([])
  })

  it('every event outcome and what each personal quest unlocks are locked', () => {
    const openOutcomes = data.events.flatMap((e) => {
      const result = gate.event(`${e.type}-${e.cardId}`)
      return result.locked ? [] : result.content.options.filter((o) => !o.outcome.locked).map((o) => o.outcome.id)
    })
    expect(openOutcomes).toEqual([])
    const openQuests = data.personalQuests.filter((q) => {
      const result = gate.personalQuest(q.cardId)
      return !result.locked && !result.content.unlocks.locked
    })
    expect(openQuests.map((q) => q.cardId)).toEqual([])
  })

  it('no name or text of locked content appears anywhere in what the gate returned', () => {
    const lockedScenarios = data.scenarios.filter((s) => gate.scenario(s.id).locked)
    const lockedClasses = data.classes.filter((c) => gate.class(c.name).locked)
    const lockedItems = data.items.filter((i) => gate.item(i.id).locked)
    const lockedMonsters = data.monsters.filter((m) => gate.monster(m.name).locked)

    expect(lockedLeaks(lockedScenarios.map((s) => [s.id, label(`data.scenario.title.gh.${s.id}`)]))).toEqual([])
    // A goal worded like the one of scenario 1 gives nothing away.
    expect(lockedLeaks(lockedScenarios.filter((s) => data.goals[s.id] !== data.goals['1']).map((s) => [s.id, data.goals[s.id]]))).toEqual([])
    expect(lockedLeaks(lockedClasses.map((c) => [c.name, label(`data.character.gh.${c.name}`)]))).toEqual([])
    expect(
      lockedLeaks(lockedClasses.flatMap((c) => c.abilities.map((a): [string, string | undefined] => [`${c.name}/${a.cardId}`, label(`data.ability.${a.name}`)]))),
    ).toEqual([])
    expect(lockedLeaks(lockedItems.map((i) => [String(i.id), label(`data.items.gh-${i.id}`)]))).toEqual([])
    expect(lockedLeaks(lockedMonsters.map((m) => [m.name, label(`data.monster.${m.name}`)]))).toEqual([])
    expect(
      lockedLeaks(
        data.events.flatMap((e) =>
          e.options.flatMap((o) =>
            o.outcomes.map((_, n): [string, string | undefined] => [
              `${e.type}-${e.cardId}-${o.label}-${n}`,
              label(`data.events.gh.${e.type}.${e.cardId}.options.${o.label}.outcomes.${n}.narrative`),
            ]),
          ),
        ),
      ),
    ).toEqual([])
    const achievementKeys = Object.keys(data.labels).filter((k) => /^data\.(global|party)Achievements\.[^.]+$/.test(k))
    expect(lockedLeaks(achievementKeys.map((k) => [k.split('.').slice(1).join('.'), label(k)]))).toEqual([])
  })
})
