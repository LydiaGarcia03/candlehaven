/**
 * An ability card in words, from its data. Each half becomes a few lines: the main action, what goes with it,
 * texts written out on the card and the area drawn as hexagons. Terms come from the glossary (docs/regras.md).
 */
import { CONDITION_LABELS, ELEMENT_LABELS, TERM_LABELS } from '../../content/glossary.ts'
import type { GameAction } from '../../data/schema.ts'
import type { AbilityCardView } from '../../reveal/index.ts'
import { BONUS_LABELS, renderMarkup } from '../../ui/markup.ts'

export interface AreaHex {
  x: number
  y: number
  /** The hexagon of whoever uses the card. */
  self: boolean
}

export type CardLine = { kind: 'main' | 'sub' | 'text' | 'note'; text: string } | { kind: 'area'; hexes: AreaHex[] }

type Texts = Record<string, string>

const VALUE_LABELS: Record<string, string> = {
  attack: 'Ataque',
  move: 'Mover',
  range: 'Alcance',
  heal: TERM_LABELS.heal,
  loot: TERM_LABELS.loot,
  shield: TERM_LABELS.shield,
  retaliate: TERM_LABELS.retaliate,
  pierce: TERM_LABELS.pierce,
  push: TERM_LABELS.push,
  pull: TERM_LABELS.pull,
  jump: TERM_LABELS.jump,
  fly: TERM_LABELS.fly,
}

/** Actions that open a half of the card, in big letters. */
const MAIN = new Set(['attack', 'move', 'heal', 'loot', 'shield', 'retaliate', 'push', 'pull', 'condition', 'summon'])
/** Short details that share one line: "Alcance 3, Imobilizar". */
const SHORT = new Set(['range', 'target', 'condition', 'pierce', 'push', 'pull', 'jump', 'fly'])

const TARGETS: Record<string, string> = {
  self: 'próprio',
  enemies: 'vise todos os inimigos',
  enemyAdjacent: 'vise um inimigo adjacente',
  enemiesAdjacent: 'vise todos os inimigos adjacentes',
  enemiesMovedThrough: 'vise todos os inimigos atravessados',
  enemiesRange: 'vise todos os inimigos a até {0}',
  enemiesRangeExact: 'vise todos os inimigos a exatamente {0}',
  allyAdjacent: 'um aliado adjacente',
  alliesAdjacent: 'todos os aliados adjacentes',
  alliesEnemies: 'todos os aliados e inimigos',
  allyAffectAdjacent: 'afeta um aliado adjacente',
  allyAffectRange: 'afeta um aliado a até {0}',
  alliesAffect: 'afeta todos os aliados',
  alliesAdjacentAffect: 'afeta todos os aliados adjacentes',
  alliesRangeAffect: 'afeta todos os aliados a até {0}',
  selfAlliesAffect: 'afeta você e todos os aliados',
  selfAlliesAdjacentAffect: 'afeta você e todos os aliados adjacentes',
  selfAlliesAffectRange: 'afeta você e todos os aliados a até {0}',
}

const MISSING = 'O texto não está nos dados do app. Veja a carta física.'
const LOST_NOTE = 'Depois de usar, a carta é perdida.'
const NOTES: Record<string, string> = {
  persistent: 'Persistente: fica na mesa.',
  round: 'Vale até o fim da rodada.',
  lost: LOST_NOTE,
}

const plain = (text: string) => text.replace(/<br\s*\/?>/g, ' ').replace(/\s{2,}/g, ' ').trim()

function written(value: unknown, texts: Texts): string {
  const resolveData = (key: string): string | undefined => {
    const text = texts[key]
    return text === undefined ? undefined : renderMarkup(text, { resolveData })
  }
  return plain(renderMarkup(String(value ?? ''), { resolveData }))
}

function targetText(value: string): string {
  const [id = '', range = ''] = value.split(':')
  const n = Number.parseInt(range, 10)
  return (TARGETS[id] ?? '').replace('{0}', `${n} ${n === 1 ? 'hexágono' : 'hexágonos'}`)
}

function elementNames(value: string): string {
  const names = value.split(':').map((id) => ELEMENT_LABELS[id as keyof typeof ELEMENT_LABELS] ?? 'qualquer elemento')
  if (names.length === 2 && names[0] === names[1]) return 'dois elementos quaisquer'
  return names.join(' e ')
}

const isCard = (a: GameAction, name: string) => a.type === 'card' && String(a.value).split(':')[0] === name
const isSlot = (a: GameAction) => isCard(a, 'slot') || isCard(a, 'slotXp')

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/** "6 espaços, com 1 de XP no 2º, 4º e 6º". */
function slotsText(slots: readonly GameAction[]): string {
  const count = `${slots.length} ${slots.length === 1 ? 'espaço' : 'espaços'}`
  const paid = slots.flatMap((a, i) => (isCard(a, 'slotXp') ? [`${i + 1}º`] : []))
  if (paid.length === 0) return count
  // Every paid space of a card gives the same XP.
  const xp = `${String(slots.find((a) => isCard(a, 'slotXp'))?.value).split(':')[1] ?? 1} de XP`
  if (paid.length === slots.length) return `${count}, com ${xp}${slots.length === 1 ? '' : ' em cada um'}`
  const last = paid.pop()
  return `${count}, com ${xp} no ${paid.length > 0 ? `${paid.join(', ')} e ${last}` : last}`
}

function summonText(a: GameAction, texts: Texts): string {
  const s = (a.valueObject ?? {}) as Record<string, unknown>
  const stats = (
    [
      ['health', 'Vida'],
      ['attack', 'Ataque'],
      ['movement', 'Mover'],
      ['range', 'Alcance'],
    ] as const
  ).flatMap(([key, label]) => (s[key] === undefined || s[key] === '' ? [] : [`${label} ${written(s[key], texts)}`]))
  const name = written(texts[`data.summon.${String(s.name)}`] ?? '', texts)
  return `Invocar${name ? ` ${name}` : ''}: ${stats.join(', ')}`
}

/** One action by itself, without what hangs from it. Empty when it is only layout. */
function label(a: GameAction, texts: Texts): string {
  const value = String(a.value ?? '')
  const word = VALUE_LABELS[a.type]
  if (word !== undefined) {
    if (value === '') return word
    if (a.valueType === 'add' || a.valueType === 'plus' || a.valueType === 'addition') return `+${written(value, texts)} ${BONUS_LABELS[a.type] ?? word}`
    if (a.valueType === 'minus') return `−${written(value, texts)} ${word}`
    return `${word} ${written(value, texts)}`
  }
  switch (a.type) {
    case 'target':
      return a.valueType === 'add' || a.valueType === 'plus' ? `+${value} ${value === '1' ? 'alvo' : 'alvos'}` : `${value === '1' ? 'Alvo' : 'Alvos'} ${written(value, texts)}`
    case 'condition':
      return CONDITION_LABELS[value.split(':')[0] as keyof typeof CONDITION_LABELS] ?? ''
    case 'element':
      return `${a.valueType === 'minus' ? 'Consome' : 'Cria'} ${elementNames(value)}`
    case 'specialTarget':
      return targetText(value)
    case 'custom':
      // A text the source data does not have is said to be missing, never skipped.
      return written(value, texts) || (/%(data|character)\./.test(value) ? MISSING : '')
    case 'box':
      return written(value, texts)
    case 'summon':
      return summonText(a, texts)
    case 'sufferDamage':
      return `Sofre ${value} de dano`
    case 'card':
      return value.startsWith('experience:') ? `${value.slice('experience:'.length)} de XP` : (NOTES[value] ?? '')
    default:
      return ''
  }
}

const joined = (parts: readonly string[], by = ', ') => parts.filter(Boolean).join(by)

/** An action and all that hangs from it, in one sentence. Areas are drawn apart. */
function sentence(a: GameAction, texts: Texts): string {
  const children = a.subActions ?? []
  if (a.type === 'area') return ''
  if (a.type === 'concatenation' || a.type === 'grid') {
    const and = String(a.value ?? '').startsWith('and')
    return joined([...children.filter((c) => !isSlot(c)).map((c) => sentence(c, texts)), slotsIn(children)], and ? ' e ' : ', ')
  }
  const own = label(a, texts)
  const rest = joined(children.map((c) => sentence(c, texts)))
  if (!rest) return own
  if (!own) return rest
  return a.type === 'element' || a.type === 'box' ? `${own}: ${rest}` : `${own}, ${rest}`
}

function slotsIn(actions: readonly GameAction[]): string {
  const slots = actions.filter(isSlot)
  return slots.length > 0 ? slotsText(slots) : ''
}

function areaHexes(value: unknown): AreaHex[] {
  return [...String(value ?? '').matchAll(/\((-?\d+),(-?\d+),([a-z]+)[^)]*\)/g)]
    // "enhance" is only the place for an enhancement sticker.
    .filter((m) => m[3] !== 'enhance' && m[3] !== 'invisible')
    .map((m) => ({ x: Number(m[1]), y: Number(m[2]), self: m[3] === 'active' }))
}

function areas(a: GameAction): CardLine[] {
  if (a.type === 'area') {
    const hexes = areaHexes(a.value)
    return hexes.length > 0 ? [{ kind: 'area', hexes }] : []
  }
  return (a.subActions ?? []).flatMap(areas)
}

/** What hangs from a main action: short details in one line, whom it targets in the next, texts and conditions of use in their own. */
function details(actions: readonly GameAction[], texts: Texts): CardLine[] {
  const short = joined(actions.filter((a) => SHORT.has(a.type)).map((a) => sentence(a, texts)))
  const others = actions
    .filter((a) => !SHORT.has(a.type) && a.type !== 'area' && a.type !== 'specialTarget')
    .map((a): CardLine => ({ kind: a.type === 'custom' ? 'text' : 'sub', text: sentence(a, texts) }))
  const targets = actions.filter((a) => a.type === 'specialTarget').map((a): CardLine => ({ kind: 'sub', text: sentence(a, texts) }))
  return [...(short ? [{ kind: 'sub', text: short } as const] : []), ...targets, ...others]
}

function lines(actions: readonly GameAction[], texts: Texts): CardLine[] {
  const slots = slotsIn(actions)
  return [
    ...actions.flatMap((a): CardLine[] => {
      const children = a.subActions ?? []
      if (isSlot(a)) return []
      if (a.type === 'card') return [{ kind: isCard(a, 'experience') ? 'sub' : 'note', text: label(a, texts) }]
      if (a.type === 'grid') return lines(children, texts)
      if (a.type === 'box') return [{ kind: 'sub', text: label(a, texts) }, ...lines(children, texts)]
      if (a.type === 'concatenation') {
        // Marks side by side on the card (XP, persistent, spaces, lost): one line each here.
        const marks = children.every((c) => c.type === 'card' || c.type === 'concatenationSpacer')
        // "Imobilizar e Empurrar 1": actions joined by "and" are one, so that what follows is about all of them.
        const [and, count] = String(a.value ?? '').split(':')
        if (and === 'and') {
          const n = Number(count ?? children.length)
          return [{ kind: 'main', text: joined(children.slice(0, n).map((c) => sentence(c, texts)), ' e ') }, ...lines(children.slice(n), texts)]
        }
        // An action printed next to an element or to its XP keeps its own line and its big letters.
        const action = children[0]
        if (marks || (action && MAIN.has(action.type) && action.valueType === undefined)) return lines(children, texts)
        return [{ kind: 'sub', text: sentence(a, texts) }, ...areas(a)]
      }
      if (MAIN.has(a.type)) {
        const kind = a.type === 'summon' || a.small ? 'sub' : 'main'
        return [{ kind, text: label(a, texts) }, ...details(children, texts), ...areas(a)]
      }
      if (a.type === 'custom') return [{ kind: 'text', text: label(a, texts) }, ...lines(children, texts)]
      return [{ kind: 'sub', text: sentence(a, texts) }, ...areas(a)]
    }),
    ...(slots ? [{ kind: 'sub', text: slots } as const] : []),
  ]
    .filter((line) => line.kind === 'area' || line.text !== '')
    .map((line) => (line.kind === 'sub' ? { ...line, text: capital(line.text) } : line))
}

export interface CardHalf {
  lines: CardLine[]
  /** The half in a few words, for the list. */
  summary: string
}

export function cardHalf(card: AbilityCardView, half: 'top' | 'bottom'): CardHalf {
  const actions = half === 'top' ? card.actions : card.bottomActions
  const lost = half === 'top' ? card.lost : card.bottomLost
  const all = lines(actions, card.texts)
  const said = all.some((line) => line.kind === 'note' && line.text === LOST_NOTE)
  // The way the card is spent goes last, once.
  const notes = [...all.filter((line) => line.kind === 'note'), ...(lost && !said ? [{ kind: 'note', text: LOST_NOTE } as const] : [])]
  const body = all.filter((line) => line.kind !== 'note')
  const first = body.find((line) => line.kind === 'main') ?? body.find((line) => line.kind !== 'area')
  return { lines: [...body, ...notes], summary: first && first.kind !== 'area' && first.text !== MISSING ? first.text : 'Veja a carta' }
}
