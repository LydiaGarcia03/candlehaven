import { useState, type ReactNode } from 'react'
import { CONDITION_LABELS, TERM_LABELS, type ConditionId } from '../../content/glossary.ts'
import { MODIFIER_BUTTONS, resolveAttack, stanceFrom, type ModifierCard } from '../../rules/attack.ts'
import { damage, setCondition, type CombatState, type Figure } from '../../rules/combat.ts'
import { isNegative } from '../../rules/conditions.ts'
import { Button } from '../../ui/Button.tsx'
import { Chip } from '../../ui/Chip.tsx'
import { ConditionIcon } from '../../ui/ConditionIcon.tsx'
import { BackIcon, EraseIcon, IconButton } from '../../ui/icons.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { useCombat } from './combat-context.ts'
import { figureName, monsterLabel, rankLabel, statsFor } from './content.ts'
import { useHpBuzz } from './device.ts'
import { Stepper } from './Stepper.tsx'

const STANCE_TEXT = {
  advantage: 'Vantagem (Fortalecer): comprem 2 cartas e o app usa a melhor.',
  disadvantage: 'Desvantagem (Confundir): comprem 2 cartas e o app usa a pior.',
} as const

const COMMON_CARDS = MODIFIER_BUTTONS.filter((b) => !b.card.rolling)
const ROLLING_CARDS = MODIFIER_BUTTONS.filter((b) => b.card.rolling)
const ATTACK_CONDITIONS = (Object.keys(CONDITION_LABELS) as ConditionId[]).filter((id) => isNegative(id) && id !== 'curse')

interface MonsterAttack {
  attack: number | undefined
  pierce: number
  conditions: ConditionId[]
}

/** What a monster's stats give to its attacks: attack value, pierce and conditions applied. */
function monsterAttack(figure: Figure, stats: ReturnType<typeof statsFor>): MonsterAttack {
  if (figure.kind !== 'monster' || !stats) return { attack: undefined, pierce: 0, conditions: [] }
  const pierce = stats.actions.find((a) => a.type === 'pierce')
  const conditions = stats.actions
    .filter((a) => a.type === 'condition' && typeof a.value === 'string' && a.value in CONDITION_LABELS)
    .map((a) => a.value as ConditionId)
  return { attack: stats.attack, pierce: Number(pierce?.value ?? 0) || 0, conditions }
}

/** Shield or retaliate of a target, from its stats (monsters only: heroes' come from their cards and items). */
function statValue(stats: ReturnType<typeof statsFor>, type: 'shield' | 'retaliate'): number {
  const action = stats?.actions.find((a) => a.type === type)
  return Number(action?.value ?? 0) || 0
}

/**
 * "Com cálculo", in two steps. 1: who attacks (monsters), the targets, attack and bonus. 2: for each target, the
 * modifier cards drawn from the physical deck, in order; the app works out the damage (docs/regras.md, "Ataque")
 * and applies it, with the attack's conditions.
 */
export function AttackSheet({ attacker: opener, onClose }: { attacker: Figure; onClose: () => void }) {
  const { state, gate, act, monsterContext } = useCombat()
  const buzz = useHpBuzz()

  // A monster group attacks one standee at a time: the panel chooses which.
  const [attackerKey, setAttackerKey] = useState(opener.key)
  const attacker = state.figures.find((f) => f.key === attackerKey) ?? opener
  const group = opener.kind === 'monster' ? state.figures.filter((f) => f.kind === 'monster' && f.monsterId === opener.monsterId) : []
  const fromStatsOf = (figure: Figure) =>
    monsterAttack(figure, figure.kind === 'monster' ? statsFor(gate, figure.monsterId, figure.rank, monsterContext) : undefined)
  const initial = fromStatsOf(attacker)

  const foes = state.figures.filter((f) => (attacker.kind === 'monster' ? f.kind !== 'monster' : f.kind === 'monster'))
  const [step, setStep] = useState<'setup' | 'cards'>('setup')
  const [targets, setTargets] = useState<string[]>(foes.length === 1 && foes[0] ? [foes[0].key] : [])
  const [base, setBase] = useState(initial.attack ?? (attacker.kind === 'summon' ? attacker.attack : undefined) ?? 0)
  const [bonus, setBonus] = useState(0)
  const [pierce, setPierce] = useState(initial.pierce)
  const [showPierce, setShowPierce] = useState(initial.pierce > 0)
  const [done, setDone] = useState<string[]>([])
  const [cards, setCards] = useState<ModifierCard[]>([])
  const [shieldEdits, setShieldEdits] = useState<Record<string, number>>({})
  const [chosen, setChosen] = useState<ConditionId[]>(initial.conditions)
  const [showRolling, setShowRolling] = useState(false)
  const [showConditions, setShowConditions] = useState(initial.conditions.length > 0)
  const [retaliations, setRetaliations] = useState<{ from: string; value: number }[]>([])

  const attackerName = figureName(gate, attacker)
  const pickAttacker = (figure: Figure) => {
    const stats = fromStatsOf(figure)
    setAttackerKey(figure.key)
    setBase(stats.attack ?? 0)
    setPierce(stats.pierce)
    setShowPierce(stats.pierce > 0)
    setChosen(stats.conditions)
    setShowConditions(stats.conditions.length > 0)
  }

  const stance = stanceFrom(attacker.conditions)
  const pending = targets.filter((k) => !done.includes(k))
  const targetKey = pending[0]
  const target = state.figures.find((f) => f.key === targetKey)
  const targetStats = target?.kind === 'monster' ? statsFor(gate, target.monsterId, target.rank, monsterContext) : undefined
  const shield = target ? (shieldEdits[target.key] ?? statValue(targetStats, 'shield')) : 0
  const poisoned = target?.conditions.some((c) => c.id === 'poison') ?? false
  const result = resolveAttack({ base, bonus, targetPoisoned: poisoned, stance, cards, shield, pierce })
  // Summons attack with their summoner's deck (docs/regras.md, "Invocações").
  const summoner = attacker.kind === 'summon' ? state.figures.find((f) => f.key === attacker.summonerKey) : undefined
  const deck = attacker.kind === 'monster' ? 'baralho dos monstros' : `baralho de ${summoner ? figureName(gate, summoner) : attackerName}`

  const apply = () => {
    if (!target || result.damage === undefined) return
    const dealt = result.damage
    const name = figureName(gate, target)
    const survives = target.hp > dealt
    buzz()
    act(`${attackerName} atacou ${name}: ${dealt} de dano`, (s: CombatState) => {
      let next = damage(s, target.key, dealt)
      // Attack effects only on targets that survive (docs/regras.md).
      if (survives) for (const id of chosen) next = setCondition(next, target.key, id, true)
      return next
    })
    const retaliate = statValue(targetStats, 'retaliate')
    if (survives && retaliate > 0) setRetaliations((list) => [...list, { from: name, value: retaliate }])
    setDone((list) => [...list, target.key])
    setCards([])
  }

  const finished = targets.length > 0 && !targetKey
  const footer =
    step === 'setup' ? (
      <Button main tone="ink" disabled={targets.length === 0} onClick={() => setStep('cards')}>
        {targets.length === 0 ? 'Escolha um alvo' : 'Comprar cartas'}
      </Button>
    ) : finished ? (
      <Button main tone="ink" onClick={onClose}>
        Concluir ataque
      </Button>
    ) : (
      <Button main tone="ink" disabled={!target || result.damage === undefined} onClick={apply}>
        {result.damage === undefined ? 'Toque nas cartas compradas' : `Aplicar ${result.damage} de dano`}
      </Button>
    )

  return (
    <Sheet title={`Ataque de ${attackerName}`} onClose={onClose} footer={footer}>
      {retaliations.map((r, index) => (
        <div key={index} className="flex items-center justify-between gap-3 rounded-base bg-ground p-3">
          <p className="text-support">
            {TERM_LABELS.retaliate} {r.value} de {r.from}: se {attackerName} estiver adjacente, sofre {r.value}.
          </p>
          <Button
            className="shrink-0"
            tone="ink"
            onClick={() => {
              setRetaliations((list) => list.filter((_, i) => i !== index))
              act(`${attackerName}: retaliação ${r.value}`, (s) => damage(s, attacker.key, r.value))
            }}
          >
            Aplicar
          </Button>
        </div>
      ))}

      {step === 'setup' ? (
        <>
          {group.length > 1 && (
            <>
              <h3 className="text-strong font-bold">Quem ataca</h3>
              <div className="flex flex-wrap gap-2">
                {group.map((f) => (
                  <Chip key={f.key} on={f.key === attacker.key} aria-pressed={f.key === attacker.key} onClick={() => pickAttacker(f)}>
                    {figureName(gate, f)}
                  </Chip>
                ))}
              </div>
            </>
          )}

          <h3 className="text-strong font-bold">Alvos</h3>
          {foes.length === 0 && <p className="text-support text-ink-soft">Ninguém para atacar.</p>}
          {foeGroups(foes, (f) => (f.kind === 'monster' ? monsterLabel(gate, f.monsterId) : '')).map(([heading, list]) => (
            <div key={heading} className="flex flex-col gap-1">
              {heading && <p className="text-support text-ink-soft">{heading}</p>}
              <div className="flex flex-wrap gap-2">
                {list.map((f) => {
                  const on = targets.includes(f.key)
                  return (
                    <Chip
                      key={f.key}
                      on={on}
                      aria-pressed={on}
                      aria-label={`${figureName(gate, f)}, ${f.hp} de vida`}
                      onClick={() => setTargets((all) => (on ? all.filter((k) => k !== f.key) : [...all, f.key]))}
                    >
                      {f.kind === 'monster' ? `${rankLabel(f.rank)} ${f.standee}` : f.name} · {f.hp}
                    </Chip>
                  )
                })}
              </div>
            </div>
          ))}

          <div className="flex flex-col gap-2 border-t border-line pt-3">
            <Stepper label="Ataque" value={base} min={0} max={30} onChange={setBase} note={attacker.kind === 'monster' ? 'Dos atributos. Some o bônus da carta de habilidade.' : 'O valor de ataque da carta jogada.'} />
            <Stepper label="Bônus" value={bonus} min={-10} max={20} onChange={setBonus} />
            {showPierce ? (
              <Stepper label={TERM_LABELS.pierce} value={pierce} min={0} max={20} onChange={setPierce} />
            ) : (
              <Chip className="self-start border-dashed" onClick={() => setShowPierce(true)}>
                + {TERM_LABELS.pierce}
              </Chip>
            )}
          </div>
          {stance !== 'normal' && <p className="text-body font-bold">{STANCE_TEXT[stance]}</p>}
        </>
      ) : (
        target && (
          <>
            <div className="-mt-1 flex items-center gap-1">
              <IconButton aria-label="Voltar aos alvos" className="-ml-3" onClick={() => setStep('setup')}>
                <BackIcon />
              </IconButton>
              <h3 className="min-w-0 flex-1 font-display text-name font-medium break-words">{figureName(gate, target)}</h3>
              <span className="shrink-0 text-small text-ink-soft">
                Alvo {done.filter((k) => targets.includes(k)).length + 1} de {targets.length}
              </span>
            </div>
            <Stepper label={TERM_LABELS.shield} value={shield} min={0} max={20} onChange={(value) => setShieldEdits((e) => ({ ...e, [target.key]: value }))} />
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
            <Disclosure
              label={`Condições depois do ataque${chosen.length > 0 ? `: ${chosen.map((id) => CONDITION_LABELS[id]).join(', ')}` : ''}`}
              open={showConditions}
              onToggle={() => setShowConditions((v) => !v)}
            >
              <div className="flex flex-wrap gap-2">
                {ATTACK_CONDITIONS.map((id) => {
                  const on = chosen.includes(id)
                  return (
                    <Chip key={id} on={on} aria-pressed={on} className="gap-2 pl-1.5" onClick={() => setChosen((list) => (on ? list.filter((c) => c !== id) : [...list, id]))}>
                      <ConditionIcon id={id} size="chip" />
                      {CONDITION_LABELS[id]}
                    </Chip>
                  )
                })}
              </div>
            </Disclosure>
          </>
        )
      )}
    </Sheet>
  )
}

/** Targets grouped under their monster's name, standees in number order; heroes and summons in one group without a heading. */
function foeGroups(foes: Figure[], heading: (f: Figure) => string): [string, Figure[]][] {
  const groups = new Map<string, Figure[]>()
  const sorted = [...foes].sort((a, b) => (a.kind === 'monster' && b.kind === 'monster' ? a.standee - b.standee : 0))
  for (const f of sorted) groups.set(heading(f), [...(groups.get(heading(f)) ?? []), f])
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
      <Button variant="text" className="self-start" aria-expanded={open} onClick={onToggle}>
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
