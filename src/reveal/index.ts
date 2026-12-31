/**
 * src/reveal/: the only module allowed to read src/data/gh/ and src/data/goals.json (oxlint no-restricted-imports, plus a test
 * that also catches dynamic imports). Screens ask the gate and get the content or `{ locked: true, id }`.
 */
import type { BookData } from '../data/schema.ts'
import { createGate, type Gate } from './gate.ts'
import type { Discoveries } from './types.ts'

export { createGate, type Gate } from './gate.ts'
export * from './types.ts'

let loading: Promise<BookData> | undefined

/**
 * Loads the game data on demand, in separate chunks, so the first screen opens fast.
 * Every chunk is still in the service worker precache: the app works offline.
 */
export function loadGameData(): Promise<BookData> {
  loading ??= Promise.all([
    import('../data/gh/classes.json'),
    import('../data/gh/monsters.json'),
    import('../data/gh/monsterDecks.json'),
    import('../data/gh/scenarios.json'),
    import('../data/gh/sections.json'),
    import('../data/gh/items.json'),
    import('../data/gh/chests.json'),
    import('../data/gh/personalQuests.json'),
    import('../data/gh/battleGoals.json'),
    import('../data/gh/events.json'),
    import('../data/gh/labels.json'),
    import('../data/goals.json'),
  ]).then(
    // Validated by scripts/import-data.mjs when generated; not parsed again on the phone.
    ([classes, monsters, monsterDecks, scenarios, sections, items, chests, personalQuests, battleGoals, events, labels, goals]) => ({
      classes: classes.default,
      monsters: monsters.default,
      monsterDecks: monsterDecks.default,
      scenarios: scenarios.default,
      sections: sections.default,
      items: items.default,
      chests: chests.default,
      personalQuests: personalQuests.default,
      battleGoals: battleGoals.default,
      events: events.default,
      labels: labels.default,
      goals: goals.default,
    }),
  )
  return loading
}

/** The gate for a campaign, or for a one-off run with its own discoveries. */
export async function openGate(discoveries: Discoveries): Promise<Gate> {
  return createGate(await loadGameData(), discoveries)
}
