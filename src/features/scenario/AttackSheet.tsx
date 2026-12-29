import { useState } from 'react'
import { CONDITION_LABELS, TERM_LABELS, type ConditionId } from '../../content/glossary.ts'
import { MODIFIER_BUTTONS, resolveAttack, stanceFrom, type ModifierCard } from '../../rules/attack.ts'
import { damage, setCondition, type CombatState, type Figure } from '../../rules/combat.ts'
import { isNegative } from '../../rules/conditions.ts'
import { Button } from '../../ui/Button.tsx'
import { Chip } from '../../ui/Chip.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { useCombat } from './combat-context.ts'
import { figureName, statsFor } from './content.ts'
import { useHpBuzz } from './device.ts'
import { Stepper } from './Stepper.tsx'

const STANCE_TEXT = {
  advantage: 'Vantagem (Fortalecimento): comprem 2 cartas e o app usa a melhor.',
  disadvantage: 'Desvantagem (Confusão): comprem 2 cartas e o app usa a pior.',
} as const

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
 * "Com cálculo": the table taps the modifier cards drawn from the physical deck, in order; the app works out
 * the damage of each target (docs/regras.md, "Ataque") and applies it, with the attack's conditions.
 */
export function AttackSheet({ attacker, onClose }: { attacker: Figure; onClose: () => void }) {
  const { state, gate, act, monsterContext } = useCombat()
  const buzz = useHpBuzz()
  const attackerName = figureName(gate, attacker)
  const attackerStats = attacker.kind === 'monster' ? statsFor(gate, attacker.monsterId, attacker.rank, monsterContext) : undefined
  const fromStats = monsterAttack(attacker, attackerStats)

  const foes = state.figures.filter((f) => (attacker.kind === 'monster' ? f.kind !== 'monster' : f.kind === 'monster'))
  const [targets, setTargets] = useState<string[]>(foes.length === 1 && foes[0] ? [foes[0].key] : [])
  const [base, setBase] = useState(fromStats.attack ?? (attacker.kind === 'summon' ? attacker.attack : undefined) ?? 0)
  const [bonus, setBonus] = useState(0)
  const [pierce, setPierce] = useState(fromStats.pierce)
  const [done, setDone] = useState<string[]>([])
  const [cards, setCards] = useState<ModifierCard[]>([])
  const [shieldEdits, setShieldEdits] = useState<Record<string, number>>({})
  const [chosen, setChosen] = useState<ConditionId[]>(fromStats.conditions)
  const [retaliations, setRetaliations] = useState<{ from: string; value: number }[]>([])

  const stance = stanceFrom(attacker.conditions)
  const targetKey = targets.find((k) => !done.includes(k))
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
  return (
    <Sheet
      title={`Ataque de ${attackerName}`}
      onClose={onClose}
      footer={
        finished ? (
          <Button main tone="ink" onClick={onClose}>
            Concluir ataque
          </Button>
        ) : (
          <Button main tone="ink" disabled={!target || result.damage === undefined} onClick={apply}>
            {!target
              ? 'Escolha um alvo'
              : result.damage === undefined
                ? 'Toque nas cartas compradas'
                : `Aplicar ${result.damage} de dano em ${figureName(gate, target)}`}
          </Button>
        )
      }
    >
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
              act(`${attackerName}: ${TERM_LABELS.retaliate.toLowerCase()} ${r.value}`, (s) => damage(s, attacker.key, r.value))
            }}
          >
            Aplicar
          </Button>
        </div>
      ))}

      <h3 className="text-strong font-bold">Alvos</h3>
      <div className="flex flex-wrap gap-2">
        {foes.map((f) => {
          const on = targets.includes(f.key)
          return (
            <Chip
              key={f.key}
              on={on}
              aria-pressed={on}
              disabled={done.includes(f.key)}
              onClick={() => setTargets((list) => (on ? list.filter((k) => k !== f.key) : [...list, f.key]))}
            >
              {figureName(gate, f)} · {f.hp}
              {done.includes(f.key) ? ' ✓' : ''}
            </Chip>
          )
        })}
        {foes.length === 0 && <p className="text-support text-ink-soft">Ninguém para atacar.</p>}
      </div>

      <Stepper label="Ataque" value={base} min={0} max={30} onChange={setBase} note={attacker.kind === 'monster' ? 'Dos atributos. Some o bônus da carta de habilidade abaixo.' : 'O valor de ataque da carta jogada.'} />
      <Stepper label="Bônus" value={bonus} min={-10} max={20} onChange={setBonus} />
      <Stepper label={TERM_LABELS.pierce} value={pierce} min={0} max={20} onChange={setPierce} />
      {stance !== 'normal' && <p className="text-body font-bold">{STANCE_TEXT[stance]}</p>}

      {target && (
        <div className="flex flex-col gap-3 rounded-base bg-ground p-4">
          <h3 className="font-display text-name font-medium">{figureName(gate, target)}</h3>
          <Stepper label={TERM_LABELS.shield} value={shield} min={0} max={20} onChange={(value) => setShieldEdits((e) => ({ ...e, [target.key]: value }))} />
          {poisoned && <p className="text-support">Envenenado: +1 no ataque.</p>}

          <div className="flex items-center justify-between gap-2">
            <p className="text-support">
              Cartas do {deck}: {cards.length === 0 ? 'nenhuma ainda' : cards.map((c, i) => `${cardLabel(c)}${result.used.includes(i) || result.needsCards ? '' : ' (descartada)'}`).join(', ')}
            </p>
            {cards.length > 0 && (
              <Button variant="text" className="shrink-0" onClick={() => setCards((list) => list.slice(0, -1))}>
                Apagar última
              </Button>
            )}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {MODIFIER_BUTTONS.map((b) => (
              <button
                key={b.label}
                type="button"
                disabled={!result.needsCards}
                onClick={() => setCards((list) => [...list, b.card])}
                className="min-h-touch rounded-base bg-surface px-1 text-strong font-bold text-ink disabled:opacity-40"
              >
                {b.label}
              </button>
            ))}
          </div>

          <p className="text-support text-ink-soft">
            {result.steps.join(' ')}
            {result.damage === undefined ? '' : ` = ${result.damage}`}
          </p>
          <p className="text-center font-display text-hp-turn font-bold" aria-live="polite">
            {result.damage === undefined ? '–' : `${result.damage}`}
            <span className="ml-2 text-name">de dano</span>
          </p>

          <h4 className="text-strong font-bold">Depois do ataque</h4>
          <div className="flex flex-wrap gap-2">
            {(Object.keys(CONDITION_LABELS) as ConditionId[])
              .filter((id) => isNegative(id) && id !== 'curse')
              .map((id) => {
                const on = chosen.includes(id)
                return (
                  <Chip key={id} on={on} aria-pressed={on} tone="poison" onClick={() => setChosen((list) => (on ? list.filter((c) => c !== id) : [...list, id]))}>
                    {CONDITION_LABELS[id]}
                  </Chip>
                )
              })}
          </div>
        </div>
      )}
    </Sheet>
  )
}

function cardLabel(card: ModifierCard): string {
  const found = MODIFIER_BUTTONS.find((b) => b.card.value === card.value && (b.card.rolling ?? false) === (card.rolling ?? false))
  return found?.label ?? String(card.value)
}
