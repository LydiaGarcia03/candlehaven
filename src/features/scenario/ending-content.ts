/** What the ending screens show and apply: the rewards in words, and the plan from the table's choices. */
import type { RunRow } from '../../db/database.ts'
import type { EndingPlan } from '../../db/ending.ts'
import type { Gate, ItemView, ScenarioRewardsView } from '../../reveal/index.ts'
import { chestGains } from '../../rules/chest-rewards.ts'
import { heroes, heroTallies } from '../../rules/combat.ts'
import { buildEnding, NO_CHOICES, rewardCopies, type Ending, type EndingChest } from '../../rules/ending.ts'
import { scenarioResults, type HeroResult } from '../../rules/scenario-end.ts'
import { renderMarkup } from '../../ui/markup.ts'
import { supplyItem } from '../campaign/shop.ts'

const signed = (n: number) => (n > 0 ? `+${n}` : `−${Math.abs(n)}`)
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

export const itemName = (items: readonly ItemView[], id: string) => {
  const item = items.find((i) => String(i.id) === id)
  return item ? `${item.label} (item ${id})` : `Item ${id}`
}

const DECKS: Record<string, string> = { city: 'da cidade', road: 'da estrada' }

/** The rewards as the scenario book gives them, one line each. */
export function rewardLines(view: ScenarioRewardsView): string[] {
  const r = view.rewards
  const lines: string[] = []
  if (r.gold) lines.push(`${r.gold} de ouro para cada um`)
  if (r.collectiveGold) lines.push(`${Number(r.collectiveGold)} de ouro para dividir no grupo`)
  if (r.experience) lines.push(`${r.experience} de XP para cada um`)
  if (r.battleGoals) lines.push(`${plural(Number(r.battleGoals), 'marca', 'marcas')} de objetivo para cada um`)
  if (r.reputation) lines.push(`${signed(r.reputation)} de reputação`)
  if (r.prosperity) lines.push(`${signed(r.prosperity)} de prosperidade`)
  for (const a of r.globalAchievements ?? []) lines.push(`Conquista global: ${view.achievementNames[`global:${a}`] ?? a}`)
  for (const a of r.partyAchievements ?? []) lines.push(`Conquista do grupo: ${view.achievementNames[`party:${a}`] ?? a}`)
  for (const a of r.lostPartyAchievements ?? []) lines.push(`Conquista perdida: ${view.achievementNames[`party:${a}`] ?? a}`)
  for (const ref of r.items ?? []) {
    const copies = rewardCopies([ref])
    lines.push(`${itemName(view.items, copies[0]!.item)}${copies.length > 1 ? `, ${copies.length} cópias` : ''}`)
  }
  for (const { item } of rewardCopies(r.itemDesigns)) lines.push(`Projeto de item: ${itemName(view.items, item)}`)
  if (view.className) lines.push(`Nova classe: ${view.className}`)
  if (view.text) lines.push(renderMarkup(view.text))
  return lines
}

/** What the table still does by hand: cards to add, envelopes to open, conditions only the book explains. */
export function tableSteps(view: ScenarioRewardsView): string[] {
  const r = view.rewards
  const steps: string[] = []
  for (const e of r.envelopes ?? []) steps.push(`Abram o envelope ${e}.`)
  if (r.unlockCharacter) steps.push('Abram a caixa da nova classe. O que fazer com ela está em “Caixas e envelopes”, na campanha.')
  for (const event of r.events ?? []) {
    const [deck = '', card = ''] = event.split(':')
    steps.push(`Ponham o evento ${DECKS[deck] ?? deck} ${card} no baralho e embaralhem.`)
  }
  if (r.characterRetirement) steps.push(`Quem tem a missão pessoal ${String(r.characterRetirement)} acaba de cumpri-la.`)
  if (r.hints) steps.push('Uma destas recompensas tem uma condição. Confiram no livro de cenários e ajustem na ficha se precisar.')
  return steps
}

export interface EndingView {
  results: HeroResult[]
  names: Map<string, string>
  rewards: ScenarioRewardsView | undefined
  chests: EndingChest[]
  ending: Ending
}

/** Everything about this ending, from the fight, the gate (which knows a victory reveals the rewards) and the choices. */
export function endingView(run: RunRow, gate: Gate): EndingView {
  const { state } = run
  const victory = state.outcome === 'victory'
  const results = scenarioResults(heroTallies(state), state.level, victory)
  const won = gate.scenarioRewards(state.scenarioId)
  const rewards = victory && !won.locked ? won.content : undefined
  const chests = state.reveals.flatMap((r): EndingChest[] => {
    const chest = r.kind === 'chest' ? gate.chest(r.id) : undefined
    if (!chest || chest.locked) return []
    return [{ id: r.id, rewards: chest.content.rewards, applied: state.appliedChests.includes(r.id), owner: state.chestOwners?.[r.id] }]
  })
  const given = rewards?.rewards as Parameters<typeof buildEnding>[0]['rewards']
  return {
    results,
    names: new Map(heroes(state).map((h) => [h.key, h.name])),
    rewards,
    chests,
    ending: buildEnding({ victory, heroes: results, rewards: given, chests, choices: run.choices ?? NO_CHOICES }),
  }
}

/** The plan the database applies: heroes become campaign characters, and every card involved goes along. */
export function endingPlan(run: RunRow, gate: Gate, view: EndingView, listedBefore: readonly string[]): EndingPlan {
  const { ending, chests, rewards } = view
  const characterOf = new Map(heroes(run.state).map((h) => [h.key, h.characterId]))
  const cards = [
    ...(rewards?.items ?? []),
    ...chests.flatMap(({ id }) => {
      const chest = gate.chest(id)
      return chest.locked ? [] : chest.content.items
    }),
  ].map(supplyItem)
  const listed = new Set(listedBefore)
  const entering = [
    // A one-off fight may be of a scenario the campaign did not have yet.
    ...(run.campaignId === undefined ? [run.state.scenarioId] : []),
    ...(rewards ? [...rewards.unlocks, ...rewards.links] : []),
    ...ending.scenarios,
    ...chests.flatMap((c) => chestGains(c.rewards).scenarios),
  ]
  return {
    characters: ending.heroes.flatMap(({ key, gains }) => {
      const characterId = characterOf.get(key)
      return characterId === undefined ? [] : [{ characterId, gains }]
    }),
    chests: ending.chests.map((c) => ({ id: c.id, characterId: c.owner === undefined ? undefined : characterOf.get(c.owner), gains: c.gains })),
    designs: ending.designs,
    scenarios: ending.scenarios,
    reputation: ending.reputation,
    prosperity: ending.prosperity,
    cards,
    newScenarios: [...new Set(entering)].filter((id) => !listed.has(id)),
  }
}
