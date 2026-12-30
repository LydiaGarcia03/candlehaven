import { useState, type ReactNode } from 'react'
import { CONDITION_LABELS, TERM_LABELS, type ConditionId } from '../../content/glossary.ts'
import { MODIFIER_BUTTONS, resolveAttack, stanceFrom, type ModifierCard } from '../../rules/attack.ts'
import { damage, setCondition, type Figure } from '../../rules/combat.ts'
import { isNegative } from '../../rules/conditions.ts'
import { Button } from '../../ui/Button.tsx'
import { Chip } from '../../ui/Chip.tsx'
import { ConditionIcon } from '../../ui/ConditionIcon.tsx'
import { EraseIcon, IconButton } from '../../ui/icons.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { attackersOf } from './attackers.ts'
import { useCombat } from './combat-context.ts'
import { figureName, monsterLabel, rankLabel, retaliateRange, statsFor } from './content.ts'
import { useHpBuzz } from './device.ts'
import { Stepper } from './Stepper.tsx'

const STANCE_TEXT = {
  advantage: 'Vantagem (Fortalecer): comprem 2 cartas e o app usa a melhor.',
  disadvantage: 'Desvantagem (Confundir): comprem 2 cartas e o app usa a pior.',
} as const

const COMMON_CARDS = MODIFIER_BUTTONS.filter((b) => !b.card.rolling)
const ROLLING_CARDS = MODIFIER_BUTTONS.filter((b) => b.card.rolling)
const ATTACK_CONDITIONS = (Object.keys(CONDITION_LABELS) as ConditionId[]).filter((id) => isNegative(id) && id !== 'curse')

/** What the attack brings, whoever the target is. */
interface Attack {
  attackerKey: string
  base: number
  bonus: number
  pierce: number
  conditions: ConditionId[]
}

/** The last attack worked out, kept so that hitting several targets asks for its value only once. */
export interface LastAttack extends Attack {
  /** The turn it belongs to: in another one, it starts over. */
  turn: string
}

type Stats = ReturnType<typeof statsFor>

/** What a figure's stats give to its attacks: attack value, pierce and conditions applied. */
function attackOf(figure: Figure, stats: Stats): Attack {
  const pierce = stats?.actions.find((a) => a.type === 'pierce')
  const conditions = (stats?.actions ?? [])
    .filter((a) => a.type === 'condition' && typeof a.value === 'string' && a.value in CONDITION_LABELS)
    .map((a) => a.value as ConditionId)
  return {
    attackerKey: figure.key,
    base: stats?.attack ?? (figure.kind === 'summon' ? figure.attack : undefined) ?? 0,
    bonus: 0,
    pierce: Number(pierce?.value ?? 0) || 0,
    conditions,
  }
}

/** Shield or retaliate of a target, from its stats (monsters only: heroes' come from their cards and items). */
function statValue(stats: Stats, type: 'shield' | 'retaliate'): number {
  const action = stats?.actions.find((a) => a.type === type)
  return Number(action?.value ?? 0) || 0
}

export interface AttackSheetProps {
  target: Figure
  last?: LastAttack
  onAttack: (attack: LastAttack) => void
  onBack: () => void
  onClose: () => void
}

/**
 * "Calcular ataque", from the menu of whoever is hit. The table enters the attack and the modifier cards drawn from the
 * physical deck, in order; the app works out the damage (docs/regras.md, "Ataque") and applies it, with the conditions.
 */
export function AttackSheet({ target, last, onAttack, onBack, onClose }: AttackSheetProps) {
  const { state, gate, act, monsterContext } = useCombat()
  const buzz = useHpBuzz()
  const attackers = attackersOf(state, target)
  const turn = `${state.round}:${state.activeTurn ?? ''}`
  const statsOf = (figure: Figure) => (figure.kind === 'monster' ? statsFor(gate, figure.monsterId, figure.rank, monsterContext) : undefined)

  const [attack, setAttack] = useState<Attack | undefined>(() => {
    if (last?.turn === turn && attackers.some((f) => f.key === last.attackerKey)) return last
    return attackers[0] && attackOf(attackers[0], statsOf(attackers[0]))
  })
  const targetStats = statsOf(target)
  const [shield, setShield] = useState(statValue(targetStats, 'shield'))
  const [cards, setCards] = useState<ModifierCard[]>([])
  const [showBonus, setShowBonus] = useState(false)
  const [showRolling, setShowRolling] = useState(false)
  const [showConditions, setShowConditions] = useState(false)
  const [retaliation, setRetaliation] = useState<number>()

  const attacker = attackers.find((f) => f.key === attack?.attackerKey)
  const targetName = figureName(gate, target)
  if (!attack || !attacker) return null

  const change = (part: Partial<Attack>) => setAttack({ ...attack, ...part })
  const attackerName = figureName(gate, attacker)
  const stance = stanceFrom(attacker.conditions)
  const poisoned = target.conditions.some((c) => c.id === 'poison')
  const result = resolveAttack({ base: attack.base, bonus: attack.bonus, targetPoisoned: poisoned, stance, cards, shield, pierce: attack.pierce })
  // Summons attack with their summoner's deck (docs/regras.md, "Invocações").
  const summoner = attacker.kind === 'summon' ? state.figures.find((f) => f.key === attacker.summonerKey) : undefined
  const deck = attacker.kind === 'monster' ? 'baralho dos monstros' : `baralho de ${summoner ? figureName(gate, summoner) : attackerName}`

  const apply = () => {
    if (result.damage === undefined) return
    const dealt = result.damage
    const survives = target.hp > dealt
    buzz()
    act(`${attackerName} atacou ${targetName}: ${dealt} de dano`, (s) => {
      let next = damage(s, target.key, dealt)
      // Attack effects only on targets that survive (docs/regras.md).
      if (survives) for (const id of attack.conditions) next = setCondition(next, target.key, id, true)
      return next
    })
    onAttack({ ...attack, turn })
    const retaliate = statValue(targetStats, 'retaliate')
    if (survives && retaliate > 0) setRetaliation(retaliate)
    else onClose()
  }

  if (retaliation !== undefined) {
    const reach = targetStats && retaliateRange(targetStats)
    return (
      <Sheet
        title={`Ataque em ${targetName}`}
        onClose={onClose}
        footer={
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={onClose}>
              Não sofre
            </Button>
            <Button
              tone="ink"
              onClick={() => {
                act(`${attackerName}: retaliação ${retaliation}`, (s) => damage(s, attacker.key, retaliation))
                onClose()
              }}
            >
              Sofre {retaliation}
            </Button>
          </div>
        }
      >
        <p className="text-body">
          {TERM_LABELS.retaliate} {retaliation} de {targetName}: se {attackerName} estiver {reach === undefined ? 'adjacente' : `a até ${reach} de alcance`}, sofre {retaliation}.
        </p>
      </Sheet>
    )
  }

  return (
    <Sheet
      title={`Ataque em ${targetName}`}
      back={{ label: targetName, onClick: onBack }}
      onClose={onClose}
      footer={
        <Button main tone="ink" disabled={result.damage === undefined} onClick={apply}>
          {result.damage === undefined ? 'Toque nas cartas compradas' : `Aplicar ${result.damage} de dano`}
        </Button>
      }
    >
      {attackers.length > 1 ? (
        <div role="group" aria-label="Quem ataca" className="flex flex-col gap-1">
          <h3 className="text-strong font-bold">Quem ataca</h3>
          {byName(attackers, (f) => (f.kind === 'monster' ? monsterLabel(gate, f.monsterId) : '')).map(([heading, list]) => (
            <div key={heading} className="flex flex-col gap-1">
              {heading && <p className="text-support text-ink-soft">{heading}</p>}
              <div className="flex flex-wrap gap-2">
                {list.map((f) => (
                  <Chip key={f.key} on={f.key === attacker.key} aria-pressed={f.key === attacker.key} aria-label={figureName(gate, f)} onClick={() => setAttack(attackOf(f, statsOf(f)))}>
                    {f.kind === 'monster' ? `${rankLabel(f.rank)} ${f.standee}` : f.name}
                  </Chip>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-strong font-bold">Quem ataca: {attackerName}</p>
      )}

      <Stepper
        label="Ataque"
        value={attack.base}
        min={0}
        max={30}
        onChange={(base) => change({ base })}
        note={attacker.kind === 'monster' ? 'Dos atributos. Some o bônus da carta de habilidade.' : 'O valor de ataque da carta jogada.'}
      />
      <Stepper label={TERM_LABELS.shield} value={shield} min={0} max={20} onChange={setShield} />
      {stance !== 'normal' && <p className="text-support font-bold">{STANCE_TEXT[stance]}</p>}

      <div className="flex items-center gap-4 rounded-base bg-ground px-4 py-3">
        <p className="font-display text-hp-turn font-bold text-accent" aria-live="polite">
          {result.damage === undefined ? '–' : `${result.damage}`}
        </p>
        <div className="min-w-0">
          <p className="text-strong font-bold">de dano</p>
          <p className="text-support text-ink-soft">
            {result.steps.join(' ')}
            {poisoned ? ' (envenenado)' : ''}
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between gap-2">
        <p className="text-support">
          Cartas do {deck}: {cards.length === 0 ? 'nenhuma ainda' : cards.map((c, i) => `${cardLabel(c)}${result.used.includes(i) || result.needsCards ? '' : ' (descartada)'}`).join(', ')}
        </p>
        {cards.length > 0 && (
          <IconButton tone="ground" aria-label="Apagar a última carta" onClick={() => setCards((list) => list.slice(0, -1))}>
            <EraseIcon />
          </IconButton>
        )}
      </div>
      <CardGrid buttons={COMMON_CARDS} disabled={!result.needsCards} onCard={(card) => setCards((list) => [...list, card])} />
      <Disclosure label="Modificadores adicionais" open={showRolling} onToggle={() => setShowRolling((v) => !v)}>
        <CardGrid buttons={ROLLING_CARDS} disabled={!result.needsCards} onCard={(card) => setCards((list) => [...list, card])} />
      </Disclosure>
      <Disclosure label={bonusLabel(attack)} open={showBonus} onToggle={() => setShowBonus((v) => !v)}>
        <Stepper label="Bônus" value={attack.bonus} min={-10} max={20} onChange={(bonus) => change({ bonus })} />
        <Stepper label={TERM_LABELS.pierce} value={attack.pierce} min={0} max={20} onChange={(pierce) => change({ pierce })} />
      </Disclosure>
      <Disclosure
        label={`Condições depois do ataque${attack.conditions.length > 0 ? `: ${attack.conditions.map((id) => CONDITION_LABELS[id]).join(', ')}` : ''}`}
        open={showConditions}
        onToggle={() => setShowConditions((v) => !v)}
      >
        <div className="flex flex-wrap gap-2">
          {ATTACK_CONDITIONS.map((id) => {
            const on = attack.conditions.includes(id)
            return (
              <Chip
                key={id}
                on={on}
                aria-pressed={on}
                className="gap-2 pl-1.5"
                onClick={() => change({ conditions: on ? attack.conditions.filter((c) => c !== id) : [...attack.conditions, id] })}
              >
                <ConditionIcon id={id} size="chip" />
                {CONDITION_LABELS[id]}
              </Chip>
            )
          })}
        </div>
      </Disclosure>
    </Sheet>
  )
}

/** Says what is folded away, when it counts. */
function bonusLabel({ bonus, pierce }: Attack): string {
  const set = [...(bonus === 0 ? [] : [`bônus ${bonus > 0 ? '+' : '−'}${Math.abs(bonus)}`]), ...(pierce === 0 ? [] : [`${TERM_LABELS.pierce} ${pierce}`])]
  return `Bônus e ${TERM_LABELS.pierce}${set.length > 0 ? `: ${set.join(', ')}` : ''}`
}

/** Attackers under their monster's name; heroes and summons in one group without a heading. */
function byName(figures: readonly Figure[], heading: (f: Figure) => string): [string, Figure[]][] {
  const groups = new Map<string, Figure[]>()
  for (const f of figures) groups.set(heading(f), [...(groups.get(heading(f)) ?? []), f])
  return [...groups]
}

function CardGrid({ buttons, disabled, onCard }: { buttons: typeof MODIFIER_BUTTONS; disabled: boolean; onCard: (card: ModifierCard) => void }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {buttons.map((b) => (
        <button
          key={b.label}
          type="button"
          disabled={disabled}
          onClick={() => onCard(b.card)}
          className="min-h-touch rounded-base border-2 border-outline px-1 text-strong font-bold text-ink disabled:opacity-40"
        >
          {b.label}
        </button>
      ))}
    </div>
  )
}

/** Less used controls, folded away: the label is a text button with ▾ or ▴. */
function Disclosure({ label, open, onToggle, children }: { label: string; open: boolean; onToggle: () => void; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <Button variant="text" className="self-start text-left" aria-expanded={open} onClick={onToggle}>
        {label} {open ? '▴' : '▾'}
      </Button>
      {open && children}
    </div>
  )
}

function cardLabel(card: ModifierCard): string {
  const found = MODIFIER_BUTTONS.find((b) => b.card.value === card.value && (b.card.rolling ?? false) === (card.rolling ?? false))
  return found?.label ?? String(card.value)
}
