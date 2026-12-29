import { RULE_TOPICS, RULES, type Rule, type RuleTopic } from '../../content/rules.ts'

export const ruleById = (id: string) => RULES.find((r) => r.id === id)
export const rulesOf = (topic: RuleTopic) => RULES.filter((r) => r.topic === topic)
export const topicById = (id: string) => RULE_TOPICS.find((t) => t.id === id)

export interface RuleHit {
  rule: Rule
  /** The other name that matched, when the title does not have it: "desarme" → Desarmar. */
  alias?: string
}

/** Lower case, without accents, split into words. */
function words(text: string): string[] {
  return (
    text
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .toLowerCase()
      .match(/[\p{L}\p{N}]+/gu) ?? []
  )
}

interface Entry {
  rule: Rule
  title: string[]
  aliases: { name: string; words: string[] }[]
  short: string[]
  body: string[]
}

const entries: Entry[] = RULES.map((rule) => ({
  rule,
  title: words(rule.title),
  aliases: (rule.aliases ?? []).map((name) => ({ name, words: words(name) })),
  short: words(rule.short),
  body: rule.body.flatMap((p) => words(`${p.lead ?? ''} ${p.text}`)),
}))

const has = (field: readonly string[], word: string) => field.some((w) => w.startsWith(word))

/**
 * Rules where every word typed starts some word of the rule. Ignores accents and capitals.
 * Best first: in the title, in another name, in the short line, in the text.
 */
export function searchRules(query: string): RuleHit[] {
  const wanted = words(query)
  if (wanted.length === 0) return []
  return entries
    .flatMap((entry) => {
      const alias = entry.aliases.find((a) => wanted.every((w) => has(a.words, w)))
      const names = [...entry.title, ...entry.aliases.flatMap((a) => a.words)]
      const inTitle = wanted.every((w) => has(entry.title, w))
      const score = inTitle
        ? 0
        : alias
          ? 1
          : wanted.every((w) => has(names, w) || has(entry.short, w))
            ? 2
            : wanted.every((w) => has(names, w) || has(entry.short, w) || has(entry.body, w))
              ? 3
              : undefined
      if (score === undefined) return []
      const hit: RuleHit = score === 1 && alias ? { rule: entry.rule, alias: alias.name } : { rule: entry.rule }
      return [{ hit, score }]
    })
    .sort((a, b) => a.score - b.score)
    .map(({ hit }) => hit)
}
