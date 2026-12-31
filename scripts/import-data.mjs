#!/usr/bin/env node
/**
 * Imports the Gloomhaven (1st edition) data from a local clone of Lurkars/gloomhavensecretariat
 * and writes src/data/gh/. Never edit the generated files by hand: corrections go in src/data/overrides.json.
 *
 *   npm run import-data -- ../gloomhavensecretariat
 *
 * The output is validated with the schemas in src/data/schema.ts, and every reference (chest, item,
 * monster, scenario, class, event) must exist, or the import fails. Messages show only IDs and counts,
 * never game text: the data is full of spoilers.
 */
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  baseSchema,
  battleGoalSchema,
  campaignSchema,
  classDeckSourceSchema,
  classSourceSchema,
  eventSchema,
  gameDataSchema,
  gameItemSchema,
  monsterDeckSchema,
  monsterSourceSchema,
  overridesSchema,
  personalQuestSchema,
  scenarioSourceSchema,
  sectionSourceSchema,
  treasureSourceSchema,
} from '../src/data/schema.ts'

export const SOURCE_COMMIT = '6806ccf9647efa49871504e159c3a1a54d007bd2'

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const outDir = path.join(projectRoot, 'src', 'data', 'gh')
const overridesFile = path.join(projectRoot, 'src', 'data', 'overrides.json')

const errors = []
const fail = (message) => errors.push(message)

function readJson(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'))
}

function jsonFiles(dir) {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.json'))
    .map((entry) => path.join(dir, entry.name))
    .sort()
}

/** Validates with Zod. On failure, reports the file, the path and the issue code, never the value. */
function parse(schema, value, where) {
  const result = schema.safeParse(value)
  if (result.success) return result.data
  for (const issue of result.error.issues.slice(0, 5)) {
    fail(`${where}: ${issue.code} at ${issue.path.join('.') || '(root)'}`)
  }
  return undefined
}

/** Flattens a label file into dotted keys. An empty key ("") names its parent: { a: { "": "x" } } → a = x. */
function flatten(value, prefix, out) {
  if (typeof value === 'string') {
    out[prefix] = value
    return out
  }
  if (value && typeof value === 'object') {
    for (const [key, child] of Object.entries(value)) {
      flatten(child, key === '' ? prefix : `${prefix}.${key}`, out)
    }
  }
  return out
}

/** Monster ID in a room or spawn entry: the part before an adjustment such as `:+1`. */
const monsterId = (name) => name.split(':')[0]

function main() {
  const sourceRoot = path.resolve(process.argv[2] ?? path.join(projectRoot, '..', 'gloomhavensecretariat'))
  const gh = path.join(sourceRoot, 'data', 'gh')
  if (!fs.existsSync(gh)) {
    console.error(`Não encontrei ${gh}. Passe o caminho do clone do Gloomhaven Secretariat.`)
    process.exit(1)
  }

  const head = execFileSync('git', ['-C', sourceRoot, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
  if (head !== SOURCE_COMMIT) {
    console.error(`O clone está no commit ${head}; o esperado é ${SOURCE_COMMIT}.`)
    process.exit(1)
  }

  // ------------------------------------------------------------ read and validate the sources
  const classSources = jsonFiles(path.join(gh, 'character')).map((f) => parse(classSourceSchema, readJson(f), path.relative(gh, f)))
  const classDecks = jsonFiles(path.join(gh, 'character', 'deck')).map((f) => parse(classDeckSourceSchema, readJson(f), path.relative(gh, f)))
  const monsterSources = jsonFiles(path.join(gh, 'monster')).map((f) => parse(monsterSourceSchema, readJson(f), path.relative(gh, f)))
  const monsterDecks = jsonFiles(path.join(gh, 'monster', 'deck')).map((f) => parse(monsterDeckSchema, readJson(f), path.relative(gh, f)))
  const scenarioSources = jsonFiles(path.join(gh, 'scenarios')).map((f) => parse(scenarioSourceSchema, readJson(f), path.relative(gh, f)))
  const sectionSources = jsonFiles(path.join(gh, 'sections')).map((f) => parse(sectionSourceSchema, readJson(f), path.relative(gh, f)))
  const items = readJson(path.join(gh, 'items.json')).map((item, i) => parse(gameItemSchema, item, `items.json[${i}]`))
  const treasures = readJson(path.join(gh, 'treasures.json')).map((t, i) => parse(treasureSourceSchema, t, `treasures.json[${i}]`))
  const personalQuests = readJson(path.join(gh, 'personal-quests.json')).map((q, i) => parse(personalQuestSchema, q, `personal-quests.json[${i}]`))
  const battleGoals = readJson(path.join(gh, 'battle-goals.json')).map((g, i) => parse(battleGoalSchema, g, `battle-goals.json[${i}]`))
  const events = readJson(path.join(gh, 'events.json')).map((e, i) => parse(eventSchema, e, `events.json[${i}]`))
  const base = parse(baseSchema, readJson(path.join(gh, 'base.json')), 'base.json')
  const campaign = parse(campaignSchema, readJson(path.join(gh, 'campaign.json')), 'campaign.json')
  const overrides = parse(overridesSchema, readJson(overridesFile), 'src/data/overrides.json')

  if (errors.length) return finish()

  if (base.edition !== 'gh') fail(`base.json: edição inesperada`)

  // ------------------------------------------------------------ classes, with their ability cards
  const deckByName = new Map(classDecks.map((d) => [d.name, d]))
  const classes = classSources.map((c) => {
    const deck = deckByName.get(c.name)
    if (!deck) fail(`classe ${c.name}: sem baralho de habilidades`)
    return { ...c, abilities: deck?.abilities ?? [] }
  })
  const classIds = new Set(classes.map((c) => c.name))

  // ------------------------------------------------------------ monsters
  const monsterDeckNames = new Set(monsterDecks.map((d) => d.name))
  const monsters = monsterSources.map((m) => {
    const deckName = m.deck ?? m.name
    if (m.stats && !monsterDeckNames.has(deckName)) fail(`monstro ${m.name}: baralho ${deckName} não existe`)
    return { ...m, deckName }
  })
  const monsterIds = new Set(monsters.map((m) => m.name))

  // ------------------------------------------------------------ scenarios: the 95 of the scenario book
  // Solo scenarios and random dungeons are other books: out of scope for now.
  const scenarios = scenarioSources
    .filter((s) => !s.group && !s.solo)
    .map((s) => ({ ...s, id: s.index }))
    .sort((a, b) => Number(a.id) - Number(b.id) || a.id.localeCompare(b.id))
  const scenarioIds = new Set(scenarios.map((s) => s.id))
  if (scenarioIds.size !== scenarios.length) fail('cenários com ID repetido')

  // Sections belong to a scenario directly (parent) or through another section (parentSections). The parent of a
  // solo section is the number of a solo scenario, not of the campaign scenario with the same number.
  const sectionKey = (s) => (s.group ? `${s.group}-${s.index}` : s.index)
  const sectionByIndex = new Map(sectionSources.map((s) => [s.index, s]))
  const scenarioOfSection = (s, seen = new Set()) => {
    if (s.parent) return s.parent
    if (seen.has(s.index)) return undefined
    seen.add(s.index)
    const parentIndex = s.parentSections?.[0]?.[0]
    const parent = parentIndex ? sectionByIndex.get(parentIndex) : undefined
    return parent ? scenarioOfSection(parent, seen) : undefined
  }
  const sections = sectionSources
    .filter((s) => !s.group)
    .map((s) => ({ ...s, id: sectionKey(s), scenarioId: scenarioOfSection(s) }))
    .filter((s) => s.scenarioId && scenarioIds.has(s.scenarioId))
    .sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }))

  // ------------------------------------------------------------ chests
  const chests = treasures.map((t, i) => ({
    id: i + 1,
    rewards: t.split('|').map((part) => {
      const at = part.indexOf(':')
      return at < 0 ? { type: part } : { type: part.slice(0, at), value: part.slice(at + 1) }
    }),
  }))
  const chestIds = new Set(chests.map((c) => c.id))
  const itemIds = new Set(items.map((i) => i.id))
  const eventIds = new Set(events.map((e) => `${e.type}-${e.cardId}`))

  // ------------------------------------------------------------ references
  const checkMonster = (name, where) => {
    if (!monsterIds.has(monsterId(name))) fail(`${where}: monstro inexistente`)
  }
  const checkScenario = (id, where) => {
    if (!scenarioIds.has(id)) fail(`${where}: cenário ${id} inexistente`)
  }
  const checkItem = (ref, where) => {
    const id = Number(String(ref).split(':')[0])
    if (!itemIds.has(id)) fail(`${where}: item ${ref} inexistente`)
  }
  const checkRooms = (rooms, where) => {
    for (const room of rooms ?? []) {
      for (const m of room.monster ?? []) checkMonster(m.name, `${where} sala ${room.roomNumber}`)
      for (const t of room.treasures ?? []) {
        if (typeof t === 'number' && !chestIds.has(t)) fail(`${where} sala ${room.roomNumber}: baú ${t} inexistente`)
        if (typeof t === 'string' && t !== 'G') fail(`${where} sala ${room.roomNumber}: baú em formato desconhecido`)
      }
    }
  }
  const checkRules = (rules, where) => {
    for (const rule of rules ?? []) {
      for (const spawn of rule.spawns ?? []) checkMonster(spawn.monster?.name ?? '', `${where} regra`)
    }
  }

  for (const s of scenarios) {
    const where = `cenário ${s.id}`
    for (const m of s.monsters ?? []) checkMonster(m, where)
    checkRooms(s.rooms, where)
    checkRules(s.rules, where)
    for (const id of [...(s.unlocks ?? []), ...(s.links ?? []), ...(s.blocks ?? []), ...(s.requires ?? []).flat()]) checkScenario(id, where)
    for (const ref of [...(s.rewards?.items ?? []), ...(s.rewards?.itemDesigns ?? [])]) checkItem(ref, `${where} recompensa`)
    if (s.rewards?.unlockCharacter && !classIds.has(s.rewards.unlockCharacter)) fail(`${where}: classe da recompensa inexistente`)
    // Reward events are written `city:78`: the type and the card ID.
    for (const ref of s.rewards?.events ?? []) {
      if (!eventIds.has(ref.replace(':', '-'))) fail(`${where}: evento ${ref} inexistente`)
    }
  }
  for (const s of sections) {
    const where = `seção ${s.id}`
    for (const m of s.monsters ?? []) checkMonster(m, where)
    checkRooms(s.rooms, where)
    checkRules(s.rules, where)
  }
  for (const chest of chests) {
    for (const r of chest.rewards) {
      // Several items are joined with "+", e.g. `item:110+115`.
      if ((r.type === 'item' || r.type === 'itemDesign') && r.value) {
        for (const ref of r.value.split('+')) checkItem(ref, `baú ${chest.id}`)
      }
      if (r.type === 'scenario' && r.value) checkScenario(r.value, `baú ${chest.id}`)
    }
  }
  for (const q of personalQuests) {
    if (q.unlockCharacter && !classIds.has(q.unlockCharacter)) fail(`missão pessoal ${q.cardId}: classe inexistente`)
  }
  for (const type of ['city', 'road']) {
    for (const cardId of campaign.events[type]) {
      if (!eventIds.has(`${type}-${cardId}`)) fail(`campaign.json: evento ${type}-${cardId} inexistente`)
    }
  }

  // ------------------------------------------------------------ texts: pt_BR, with en where a key is missing
  const labelDir = path.join(gh, 'label')
  const labels = {}
  const missingPt = { count: 0 }
  for (const sub of ['', 'spoiler', 'events']) {
    const en = flatten(readJson(path.join(labelDir, sub, 'en.json')), 'data', {})
    const pt = flatten(readJson(path.join(labelDir, sub, 'pt_BR.json')), 'data', {})
    for (const key of Object.keys(en)) if (!(key in pt)) missingPt.count++
    Object.assign(labels, en, pt)
  }
  // The glossary in docs/regras.md wins over the source translation. Game terms in texts are markup
  // (%game.condition.wound%) and are shown with the glossary by the markup component; the few terms
  // written out in plain text are fixed one by one in overrides.json, because a blind replacement
  // would also change names and narrative.
  let overridden = 0
  for (const [key, value] of Object.entries(overrides.labels)) {
    if (!(key in labels)) fail(`overrides.json: chave de texto inexistente (${key})`)
    labels[key] = value
    overridden++
  }

  const missingLabels = {
    scenario: scenarios.filter((s) => !labels[`data.scenario.title.gh.${s.id}`]).length,
    monster: monsters.filter((m) => !labels[`data.monster.${m.name}`]).length,
    class: classes.filter((c) => !labels[`data.character.gh.${c.name}`]).length,
    item: items.filter((i) => !labels[`data.items.gh-${i.id}`]).length,
  }
  if (missingLabels.scenario || missingLabels.class || missingLabels.item) {
    fail(`textos faltando: ${JSON.stringify(missingLabels)}`)
  }

  if (errors.length) return finish()

  // ------------------------------------------------------------ write
  const data = parse(
    gameDataSchema,
    {
      classes: classes.sort((a, b) => a.name.localeCompare(b.name)),
      monsters: monsters.sort((a, b) => a.name.localeCompare(b.name)),
      monsterDecks: monsterDecks.sort((a, b) => a.name.localeCompare(b.name)),
      scenarios,
      sections,
      items: items.sort((a, b) => a.id - b.id),
      chests,
      personalQuests: personalQuests.sort((a, b) => Number(a.cardId) - Number(b.cardId)),
      battleGoals: battleGoals.sort((a, b) => Number(a.cardId) - Number(b.cardId)),
      events: events.sort((a, b) => a.type.localeCompare(b.type) || Number(a.cardId) - Number(b.cardId)),
      labels: Object.fromEntries(Object.entries(labels).sort(([a], [b]) => a.localeCompare(b))),
    },
    'saída',
  )
  if (!data) return finish()

  fs.rmSync(outDir, { recursive: true, force: true })
  fs.mkdirSync(outDir, { recursive: true })
  for (const [key, value] of Object.entries(data)) {
    fs.writeFileSync(path.join(outDir, `${key}.json`), `${JSON.stringify(value)}\n`)
    // Types for the JSON module (allowArbitraryExtensions), so TypeScript never reads the content itself.
    fs.writeFileSync(
      path.join(outDir, `${key}.d.json.ts`),
      `// Generated by scripts/import-data.mjs.\ndeclare const data: import('../schema.ts').GameData['${key}']\nexport default data\n`,
    )
  }
  fs.writeFileSync(
    path.join(outDir, 'meta.json'),
    `${JSON.stringify({ source: 'Lurkars/gloomhavensecretariat data/gh', commit: SOURCE_COMMIT, campaignEvents: campaign.events }, null, 2)}\n`,
  )

  console.log('Dados importados em src/data/gh/:')
  for (const [key, value] of Object.entries(data)) {
    console.log(`  ${key}: ${Array.isArray(value) ? value.length : Object.keys(value).length}`)
  }
  console.log(`  textos sem pt_BR (usam en): ${missingPt.count}; correções de overrides.json: ${overridden}`)
  console.log(`  sem texto próprio (usam o ID): monstros ${missingLabels.monster}`)
  return finish()
}

function finish() {
  if (errors.length) {
    console.error(`A importação falhou com ${errors.length} problema(s):`)
    for (const e of errors.slice(0, 50)) console.error(`  - ${e}`)
    process.exit(1)
  }
}

main()
