import type { BookData, GameAction, GameEvent, GameMonster, GameScenario, GameSection } from '../data/schema.ts'
import type {
  AchievementView,
  BattleGoalView,
  ChestView,
  ClassView,
  Discoveries,
  EnvelopeView,
  EventOutcomeView,
  EventView,
  ItemView,
  Locked,
  MonsterView,
  PersonalQuestView,
  Revealed,
  RevealKind,
  ScenarioRewardsView,
  ScenarioView,
  SectionView,
  Unlocked,
} from './types.ts'
import type { EventCondition, EventEffect } from '../rules/events.ts'
import { summonedIds } from '../rules/monsters.ts'
import { retirementOpeningId, tableOpenings, type Opening, type OpeningFacts, type OpeningTarget, type Retired } from '../rules/openings.ts'

/**
 * The only door to the game content. Given the data and what the table has discovered, every getter
 * returns the content, or `{ locked: true, id }` and nothing else. Unknown IDs are locked too, so not
 * even the existence of something leaks.
 *
 * Pure and synchronous: index.ts loads the real data; tests pass made-up data.
 */
export function createGate(data: BookData, discoveries: Discoveries) {
  const lock = (id: string | number): Locked => ({ locked: true, id: String(id) })
  const open = <T>(id: string | number, content: T): Unlocked<T> => ({ locked: false, id: String(id), content })

  const label = (key: string, fallback: string) => data.labels[key] ?? fallback
  const numberedTexts = (prefix: string) => {
    const texts: string[] = []
    for (let n = 1; data.labels[`${prefix}.${n}`] !== undefined; n++) texts.push(data.labels[`${prefix}.${n}`] as string)
    return texts
  }

  /** The labels an ability card needs, and the ones those texts name in turn. */
  const cardTexts = (actions: readonly GameAction[]) => {
    const texts: Record<string, string> = {}
    const take = (key: string) => {
      const text = data.labels[key]
      if (text === undefined || key in texts) return
      texts[key] = text
      named(text)
    }
    const named = (text: string) => {
      for (const m of text.matchAll(/%(data\.[^%\s:]+)[^%\s]*%/g)) take(m[1] as string)
    }
    const walk = (a: GameAction) => {
      named(String(a.value ?? ''))
      const summon = a.valueObject as { name?: unknown } | undefined
      if (a.type === 'summon' && summon?.name) take(`data.summon.${String(summon.name)}`)
      for (const sub of a.subActions ?? []) walk(sub)
    }
    for (const a of actions) walk(a)
    return texts
  }

  // -------------------------------------------------------------- what has been discovered
  const revealed = (kind: RevealKind) =>
    new Set(discoveries.reveals.filter((r) => r.kind === kind).map((r) => r.id))
  const scenarioById = new Map(data.scenarios.map((s) => [s.id, s]))
  const completed = discoveries.completedScenarios
    .map((id) => scenarioById.get(id))
    .filter((s): s is GameScenario => s !== undefined)
  const wonRewards = completed.map((s) => s.rewards ?? {})
  const firstNumber = (ref: string) => String(Number(ref.split(/[:+]/)[0]))

  const fulfilledQuests = revealed('personalQuest')
  const questById = new Map(data.personalQuests.map((q) => [q.cardId, q]))
  const fulfilled = [...fulfilledQuests].map((id) => questById.get(id)).filter((q) => q !== undefined)

  /** Scenarios on the list: the starting one, those revealed, those won and what the wins unlock. */
  const availableScenarios = new Set<string>([
    ...data.scenarios.filter((s) => s.initial).map((s) => s.id),
    ...revealed('scenario'),
    ...completed.map((s) => s.id),
    ...completed.flatMap((s) => [...(s.unlocks ?? []), ...(s.links ?? [])]),
  ])
  for (const id of availableScenarios) if (!scenarioById.has(id)) availableScenarios.delete(id)

  const availableClasses = new Set<string>([
    ...data.classes.filter((c) => !c.spoiler).map((c) => c.name),
    ...revealed('class'),
    ...wonRewards.flatMap((r) => (r.unlockCharacter ? [r.unlockCharacter] : [])),
    ...fulfilled.flatMap((q) => (q.unlockCharacter ? [q.unlockCharacter] : [])),
  ])

  const availableItems = new Set<string>([
    ...data.items
      .filter((i) => i.unlockProsperity !== undefined && i.unlockProsperity <= discoveries.prosperity)
      .map((i) => String(i.id)),
    ...revealed('item'),
    ...wonRewards.flatMap((r) => [...(r.items ?? []), ...(r.itemDesigns ?? [])].map(firstNumber)),
  ])

  /**
   * How many of each achievement the campaign holds, going through the wins in order. A global one written
   * "Type: name" replaces the one of the same type; the others add up. Party ones are held or lost.
   */
  const earnedAchievements = new Map<string, number>()
  const globalType = (id: string) => {
    const name = label(`data.globalAchievements.${id}`, '')
    return name.includes(':') ? name.split(':')[0] : undefined
  }
  const earn = (key: string) => {
    const [kind, id = ''] = key.split(':')
    const type = kind === 'global' ? globalType(id) : undefined
    if (type !== undefined) {
      for (const held of [...earnedAchievements.keys()]) {
        if (held.startsWith('global:') && globalType(held.slice('global:'.length)) === type) earnedAchievements.delete(held)
      }
    }
    earnedAchievements.set(key, kind === 'global' && type === undefined ? (earnedAchievements.get(key) ?? 0) + 1 : 1)
  }
  for (const key of revealed('achievement')) earn(key)
  for (const r of wonRewards) {
    for (const a of r.globalAchievements ?? []) earn(`global:${a}`)
    for (const a of r.partyAchievements ?? []) earn(`party:${a}`)
    for (const a of r.lostPartyAchievements ?? []) earnedAchievements.delete(`party:${a}`)
  }

  const openedEnvelopes = new Set<string>([
    ...revealed('envelope'),
    ...wonRewards.flatMap((r) => r.envelopes ?? []),
    ...fulfilled.flatMap((q) => (q.openEnvelope ? [q.openEnvelope] : [])),
  ])

  const openedChests = revealed('chest')
  const chosenOutcomes = revealed('eventOutcome')

  // Sections and monsters of the scenarios on the list.
  const sectionsOf = (scenarioId: string) => data.sections.filter((s) => s.scenarioId === scenarioId)
  const monsterIdsOf = (place: GameScenario | GameSection) => {
    const ids = new Set<string>(place.monsters ?? [])
    for (const room of place.rooms ?? []) for (const m of room.monster ?? []) ids.add(m.name.split(':')[0] as string)
    for (const rule of place.rules ?? []) {
      for (const spawn of (rule.spawns as { monster?: { name?: string } }[] | undefined) ?? []) {
        if (spawn.monster?.name) ids.add(spawn.monster.name.split(':')[0] as string)
      }
    }
    return ids
  }
  const availableMonsters = new Set<string>()
  for (const id of availableScenarios) {
    const scenario = scenarioById.get(id) as GameScenario
    for (const m of monsterIdsOf(scenario)) availableMonsters.add(m)
    for (const section of sectionsOf(id)) for (const m of monsterIdsOf(section)) availableMonsters.add(m)
  }
  const abilityDeckOf = (m: GameMonster) => data.monsterDecks.find((d) => d.name === m.deckName)
  // Whoever they summon comes with them, even when the scenario does not list it. The set grows as it is walked.
  for (const id of availableMonsters) {
    const m = data.monsters.find((x) => x.name === id)
    for (const summoned of m ? summonedIds({ ...m, abilityDeck: abilityDeckOf(m) }) : []) availableMonsters.add(summoned)
  }

  // -------------------------------------------------------------- views
  const sectionView = (s: GameSection): SectionView => ({
    id: s.id,
    name: label(`data.section.title.gh.${s.id}`, s.name),
    rooms: s.rooms ?? [],
    monsters: [...monsterIdsOf(s)],
    rules: s.rules ?? [],
  })

  const chestsIn = (rooms: GameScenario['rooms']) =>
    (rooms ?? []).flatMap((r) => (r.treasures ?? []).filter((t): t is number => typeof t === 'number'))

  const scenarioView = (s: GameScenario): ScenarioView => {
    const sections = sectionsOf(s.id)
    return {
      id: s.id,
      name: label(`data.scenario.title.gh.${s.id}`, s.name),
      goal: data.goals[s.id],
      rooms: s.rooms ?? [],
      sections: sections.map(sectionView),
      monsters: [...new Set([...monsterIdsOf(s), ...sections.flatMap((x) => [...monsterIdsOf(x)])])],
      allies: s.allies ?? [],
      objectives: s.objectives ?? [],
      rules: s.rules ?? [],
      ruleTexts: numberedTexts(`data.scenario.rules.gh.${s.id}`),
      requirements: s.requirements ?? [],
      chests: [...chestsIn(s.rooms), ...sections.flatMap((x) => chestsIn(x.rooms))],
      hasRewards: s.rewards !== undefined || (s.unlocks?.length ?? 0) > 0,
    }
  }

  const achievementName = (key: string) => {
    const [kind, id] = key.split(':') as ['global' | 'party', string]
    return label(`data.${kind}Achievements.${id}`, id)
  }

  // Views of content already checked as available. Never exposed: every public getter checks first.
  const monsterView = (id: string): MonsterView => {
    const m = data.monsters.find((x) => x.name === id)!
    return {
      ...m,
      label: label(`data.monster.${m.name}`, m.name),
      abilityDeck: abilityDeckOf(m),
      texts: cardTexts((m.stats ?? []).flatMap((s) => s.actions ?? [])),
    }
  }
  const itemView = (id: number): ItemView => {
    const i = data.items.find((x) => x.id === id)!
    return { ...i, label: label(`data.items.gh-${i.id}`, i.name), texts: numberedTexts(`data.items.gh-${i.id}`) }
  }
  const achievementView = (key: string): AchievementView => {
    const [kind, id] = key.split(':') as ['global' | 'party', string]
    return { id, kind, name: achievementName(key) }
  }

  /** One outcome of an option already chosen, with the cards and names it mentions. */
  const outcomeView = (event: GameEvent, option: GameEvent['options'][number], n: number): EventOutcomeView => {
    const out = option.outcomes[n]!
    const effects = (out.effects as EventEffect[] | undefined) ?? []
    const condition = out.condition as EventCondition | undefined
    const itemIds = [
      ...effects.filter((f) => f.type === 'itemCollective' || f.type === 'itemDesign').map((f) => Number(f.values?.[0])),
      ...(condition?.type === 'payCollectiveItem' ? [Number(condition.values?.[0])] : []),
    ]
    const achievements = effects.flatMap((f) =>
      f.type === 'partyAchievement' ? [`party:${String(f.values?.[0])}`] : f.type === 'globalAchievement' ? [`global:${String(f.values?.[0])}`] : [],
    )
    return {
      narrative: label(`data.events.gh.${event.type}.${event.cardId}.options.${option.label}.outcomes.${n}.narrative`, out.narrative ?? ''),
      effects,
      condition,
      returnToDeck: out.returnToDeck === true || option.returnToDeck === true,
      removeFromDeck: out.removeFromDeck === true || option.removeFromDeck === true,
      items: itemIds.filter((itemId) => data.items.some((i) => i.id === itemId)).map(itemView),
      achievementNames: Object.fromEntries(achievements.map((k) => [k, achievementName(k)])),
    }
  }

  const gate = {
    // ------------------------------------------------------------ scenarios
    /** Scenarios on the list, in book order. Locked ones are not listed at all. */
    listScenarios(): Unlocked<ScenarioView>[] {
      return data.scenarios.filter((s) => availableScenarios.has(s.id)).map((s) => open(s.id, scenarioView(s)))
    },
    /** Whether the book has a scenario with this number. Only the number: nothing of its content. */
    scenarioExists(id: string): boolean {
      return scenarioById.has(id)
    },
    scenario(id: string): Revealed<ScenarioView> {
      const s = scenarioById.get(id)
      return s && availableScenarios.has(id) ? open(id, scenarioView(s)) : lock(id)
    },
    /** Whether two scenarios of the list are linked, as printed on their pages. False if either is locked. */
    linkedScenarios(a: string, b: string): boolean {
      if (!availableScenarios.has(a) || !availableScenarios.has(b)) return false
      return (scenarioById.get(a)?.links ?? []).includes(b) || (scenarioById.get(b)?.links ?? []).includes(a)
    },
    /** Revealed by winning the scenario. Before that the screen only says there is a reward. */
    scenarioRewards(id: string): Revealed<ScenarioRewardsView> {
      const s = scenarioById.get(id)
      if (!s || !discoveries.completedScenarios.includes(id)) return lock(id)
      const rewards = s.rewards ?? {}
      const achievementKeys = [
        ...(rewards.globalAchievements ?? []).map((a) => `global:${a}`),
        ...(rewards.partyAchievements ?? []).map((a) => `party:${a}`),
        ...(rewards.lostPartyAchievements ?? []).map((a) => `party:${a}`),
      ]
      return open(id, {
        id,
        rewards,
        items: [...(rewards.items ?? []), ...(rewards.itemDesigns ?? [])]
          .map((ref) => Number(firstNumber(ref)))
          .filter((itemId) => data.items.some((i) => i.id === itemId))
          .map(itemView),
        text: typeof rewards.custom === 'string' ? label(rewards.custom.replaceAll('%', ''), rewards.custom) : undefined,
        className: rewards.unlockCharacter ? label(`data.character.gh.${rewards.unlockCharacter}`, rewards.unlockCharacter) : undefined,
        unlocks: s.unlocks ?? [],
        links: s.links ?? [],
        blocks: s.blocks ?? [],
        achievementNames: Object.fromEntries(achievementKeys.map((k) => [k, achievementName(k)])),
      })
    },

    // ------------------------------------------------------------ monsters
    /** Monsters of the scenarios on the list. */
    listMonsters(): Unlocked<MonsterView>[] {
      return data.monsters.filter((m) => availableMonsters.has(m.name)).map((m) => open(m.name, monsterView(m.name)))
    },
    monster(id: string): Revealed<MonsterView> {
      return availableMonsters.has(id) && data.monsters.some((m) => m.name === id) ? open(id, monsterView(id)) : lock(id)
    },

    // ------------------------------------------------------------ classes
    /** Every class: locked ones show only their ID, which is the symbol on the box. */
    listClasses(): Revealed<ClassView>[] {
      return data.classes.map((c) => gate.class(c.name))
    },
    class(id: string): Revealed<ClassView> {
      const c = data.classes.find((x) => x.name === id)
      if (!c || !availableClasses.has(id)) return lock(id)
      return open(id, {
        ...c,
        label: label(`data.character.gh.${c.name}`, c.name),
        perkLabels: Object.fromEntries(
          c.perks.flatMap((p) => [...String(p.custom ?? '').matchAll(/%(data\.[^%\s]+)%/g)].map((m) => [m[1] as string, data.labels[m[1] as string] ?? ''])),
        ),
        abilities: c.abilities.map((a) => ({
          name: a.name,
          label: label(`data.ability.${a.name}`, a.name),
          cardId: a.cardId,
          level: a.level,
          initiative: a.initiative,
          actions: a.actions,
          bottomActions: a.bottomActions,
          lost: a.lost,
          bottomLost: a.bottomLost,
          texts: cardTexts([...a.actions, ...a.bottomActions]),
        })),
      })
    },

    // ------------------------------------------------------------ items
    /** Items in the shop or owned: by prosperity, design, chest or reward. */
    listItems(): Unlocked<ItemView>[] {
      return data.items.filter((i) => availableItems.has(String(i.id))).map((i) => open(i.id, itemView(i.id)))
    },
    item(id: string | number): Revealed<ItemView> {
      const key = String(id)
      return availableItems.has(key) && data.items.some((i) => String(i.id) === key) ? open(key, itemView(Number(key))) : lock(key)
    },

    /** Whether the box has an item with this number. Only the number: nothing of its content. */
    itemExists(id: string): boolean {
      return data.items.some((i) => String(i.id) === id)
    },

    // ------------------------------------------------------------ chests
    /** "Baú 67, fechado" until "Abrimos este baú". */
    chest(id: string | number): Revealed<ChestView> {
      const key = String(id)
      const c = data.chests.find((x) => String(x.id) === key)
      if (!c || !openedChests.has(key)) return lock(key)
      const items = c.rewards
        .filter((r) => r.type === 'item' || r.type === 'itemDesign')
        .flatMap((r) => (r.value ?? '').split('+').map(Number))
        .filter((itemId) => data.items.some((i) => i.id === itemId))
        .map(itemView)
      return open(key, { id: c.id, rewards: c.rewards, items, text: data.labels[`data.treasures.gh.${c.id}`] })
    },

    // ------------------------------------------------------------ events
    /** The card front and its options are read at the table; each option's outcome stays locked until chosen. */
    event(id: string): Revealed<EventView> {
      const e = data.events.find((x) => `${x.type}-${x.cardId}` === id)
      if (!e) return lock(id)
      const base = `data.events.gh.${e.type}.${e.cardId}`
      return open(id, {
        id,
        type: e.type,
        cardId: e.cardId,
        narrative: label(`${base}.narrative`, e.narrative),
        options: e.options.map((o) => {
          const outcomeId = `${id}-${o.label}`
          const outcome: Revealed<EventOutcomeView[]> = chosenOutcomes.has(outcomeId)
            ? open(outcomeId, o.outcomes.map((_, n) => outcomeView(e, o, n)))
            : lock(outcomeId)
          return { label: o.label, narrative: label(`${base}.options.${o.label}.narrative`, o.narrative), outcome }
        }),
      })
    },

    // ------------------------------------------------------------ personal quests and battle goals
    /** Only the owner sees it (the screen hides it behind a hold); what it unlocks waits for it to be fulfilled. */
    personalQuest(id: string): Revealed<PersonalQuestView> {
      const q = questById.get(id)
      if (!q) return lock(id)
      const unlocks = fulfilledQuests.has(id)
        ? open(id, { classId: q.unlockCharacter, envelope: q.openEnvelope })
        : lock(id)
      return open(id, {
        id,
        name: label(`data.personalQuest.gh.${id}`, id),
        requirements: q.requirements.map((r, n) => ({ text: label(`data.personalQuest.gh.${id}.${n + 1}`, r.name), counter: r.counter })),
        unlocks,
      })
    },
    battleGoal(id: string): Revealed<BattleGoalView> {
      const g = data.battleGoals.find((x) => x.cardId === id)
      if (!g) return lock(id)
      return open(id, { ...g, label: label(`data.battleGoals.${id}`, g.name), text: label(`data.battleGoals.${id}.text`, '') })
    },

    // ------------------------------------------------------------ achievements and envelopes
    /** Earned achievements only. ID: `global:${id}` or `party:${id}`. */
    listAchievements(): Unlocked<AchievementView>[] {
      return [...earnedAchievements.keys()].sort().map((key) => open(key, achievementView(key)))
    },
    /** How many times each achievement is held, for the scenario requirements. */
    achievementCounts(): ReadonlyMap<string, number> {
      return earnedAchievements
    },
    achievement(key: string): Revealed<AchievementView> {
      return earnedAchievements.has(key) ? open(key, achievementView(key)) : lock(key)
    },
    /** Boxes, envelopes and event cards whose condition is met, and nothing about the others. Done ones are still listed. */
    openings(facts: Omit<OpeningFacts, 'held'>, retired: readonly Retired[] = []): Opening[] {
      const key = (t: OpeningTarget) => `${t.kind}:${t.id}`
      const opened = new Set([...revealed('class')].map((id) => `class:${id}`).concat([...revealed('envelope')].map((id) => `envelope:${id}`)))
      const fromScenarios = completed.flatMap((s): Opening[] => {
        const targets: OpeningTarget[] = [
          ...(s.rewards?.unlockCharacter ? [{ kind: 'class' as const, id: s.rewards.unlockCharacter }] : []),
          ...(s.rewards?.envelopes ?? []).map((id) => ({ kind: 'envelope' as const, id })),
        ]
        return targets.map((target) => {
          const already = opened.has(key(target))
          opened.add(key(target))
          return { id: `scenario-${s.id}-${target.kind}-${target.id}`, reason: { type: 'scenario', id: s.id }, target, already, events: [] }
        })
      })
      const known = (t: OpeningTarget) => !(t.kind === 'class' ? gate.class(t.id) : gate.envelope(t.id)).locked
      const fromTable = tableOpenings({ ...facts, held: (id) => earnedAchievements.get(id) ?? 0 }).map((o): Opening => ({ ...o, already: o.target !== undefined && known(o.target) }))
      const fromRetired = retired.map(({ id, name, target }): Opening => ({ id: retirementOpeningId(id), reason: { type: 'retirement', name }, target, already: known(target), events: [] }))
      return [...fromScenarios, ...fromTable, ...fromRetired]
    },
    envelope(id: string): Revealed<EnvelopeView> {
      return openedEnvelopes.has(id) ? open(id, { id }) : lock(id)
    },
  }
  return gate
}

export type Gate = ReturnType<typeof createGate>
