import { useState } from 'react'
import { CONDITION_EFFECTS } from '../../content/conditions.ts'
import { CONDITION_LABELS, type ConditionId } from '../../content/glossary.ts'
import { newId } from '../../db/reveal-ids.ts'
import {
  addSummon,
  changeStandee,
  damage,
  healFigure,
  removeFigure,
  setCondition,
  setExhausted,
  type Figure,
} from '../../rules/combat.ts'
import { Button } from '../../ui/Button.tsx'
import { ConditionTiles } from '../../ui/ConditionTiles.tsx'
import { HpControl } from '../../ui/HpControl.tsx'
import { IconButton, PencilIcon, PersonIcon, PlusIcon } from '../../ui/icons.tsx'
import { NumberPad } from '../../ui/NumberPad.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { itemText, itemViews, usageText } from '../character/items.ts'
import { attackersOf } from './attackers.ts'
import { useCombat } from './combat-context.ts'
import { figureName, monsterLabel, rankLabel, statsFor, summonsBy } from './content.ts'
import { useHpBuzz } from './device.ts'
import { MonsterStatsStrip } from './MonsterStatsStrip.tsx'
import { Stepper } from './Stepper.tsx'
import { SummonMonster } from './SummonMonster.tsx'
import { useTapHp } from './tap-hp.ts'

type Pad = 'damage' | 'heal' | 'standee' | 'summon'

/**
 * Everything about one figure: health, damage and heal totals, conditions, stats and leaving the board.
 * `onCharacter`: opens the hero's sheet. Left out when the board already shows the button for it.
 * `onSummoned`: this monster brought another, by its key.
 */
export function FigureSheet({
  figure,
  onClose,
  onCharacter,
  onAttack,
  onSummoned,
}: {
  figure: Figure
  onClose: () => void
  onCharacter?: () => void
  onAttack: () => void
  onSummoned: (key: string) => void
}) {
  const { act, gate, state, monsterContext } = useCombat()
  const buzz = useHpBuzz()
  const tapHp = useTapHp()
  const [pad, setPad] = useState<Pad>()
  const name = figureName(gate, figure)
  const stats = figure.kind === 'monster' ? statsFor(gate, figure.monsterId, figure.rank, monsterContext) : undefined
  const summons = figure.kind === 'monster' && figure.hp > 0 ? summonsBy(gate, figure.monsterId, monsterContext) : []
  const has = (id: ConditionId) => figure.conditions.some((c) => c.id === id)
  const poisoned = has('poison')

  return (
    <>
      <Sheet
        title={figure.kind === 'monster' ? monsterLabel(gate, figure.monsterId) : name}
        subtitle={
          figure.kind === 'monster' && (
            <span className={figure.rank === 'elite' ? 'text-elite' : 'text-ink-soft'}>
              {rankLabel(figure.rank)} {figure.standee}
            </span>
          )
        }
        onClose={onClose}
        titleAction={
          figure.kind === 'monster' ? (
            <IconButton aria-label="Trocar o número da miniatura" onClick={() => setPad('standee')}>
              <PencilIcon />
            </IconButton>
          ) : (
            figure.kind === 'hero' &&
            onCharacter && (
              <IconButton aria-label={`Ficha de ${name}`} onClick={onCharacter}>
                <PersonIcon />
              </IconButton>
            )
          )
        }
      >
        {stats && <MonsterStatsStrip stats={stats} />}
        {figure.kind === 'monster' && figure.adjustment && (
          <p className="text-support text-ink-soft">Ajuste do livro de cenários: {figure.adjustment}</p>
        )}
        {figure.kind === 'monster' && <hr className="border-t-2 border-line" />}

        <HpControl
          size="sheet"
          name={name}
          value={figure.hp}
          max={figure.maxHp}
          onChange={(delta) => {
            tapHp(figure, delta)
            if (delta < 0 && figure.kind !== 'hero' && figure.hp <= 1) onClose()
          }}
        />
        <div className={`grid gap-2 ${figure.kind === 'hero' ? 'grid-cols-2' : 'grid-cols-[1fr_1fr_auto]'}`}>
          <Button variant="secondary" onClick={() => setPad('damage')}>
            Dano
          </Button>
          <Button variant="secondary" onClick={() => setPad('heal')}>
            Cura
          </Button>
          {figure.kind !== 'hero' && (
            <Button
              variant="secondary"
              onClick={() => {
                act(`${name}: derrotado`, (s) => removeFigure(s, figure.key))
                onClose()
              }}
            >
              Derrotado
            </Button>
          )}
        </div>
        {state.mode === 'calculated' && figure.hp > 0 && attackersOf(state, figure).length > 0 && (
          <Button tone="ink" onClick={onAttack}>
            Calcular ataque
          </Button>
        )}
        {summons.length > 0 && (
          <Button tone="ink" onClick={() => setPad('summon')}>
            <PlusIcon />
            Invocar
          </Button>
        )}

        <ConditionTiles
          active={figure.conditions.map((c) => c.id)}
          onToggle={(id, on) => act(`${name}: ${on ? '' : 'sem '}${CONDITION_LABELS[id]}`, (s) => setCondition(s, figure.key, id, on))}
        />
        {figure.conditions.map((c) => (
          <p key={c.id} className="text-support text-ink-soft">
            <b className="text-ink">{CONDITION_LABELS[c.id]}:</b> {CONDITION_EFFECTS[c.id]}
          </p>
        ))}

        {figure.kind === 'hero' && figure.items && (
          <>
            <h3 className="text-strong font-bold">Itens levados</h3>
            <ul className="flex flex-col gap-2">
              {itemViews(gate, figure.items).map((item) => (
                <li key={item.id}>
                  <span className="block text-body font-bold">{item.label}</span>
                  <span className="block text-support text-ink-soft">
                    {itemText(item)} {usageText(item)}
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
        {figure.kind === 'hero' && (
          <>
            <Button variant="secondary" onClick={() => setPad('summon')}>
              Invocar
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                act(`${name}: ${figure.exhausted ? 'voltou' : 'exausto'}`, (s) => setExhausted(s, figure.key, !figure.exhausted))
                onClose()
              }}
            >
              {figure.exhausted ? 'Não está mais exausto' : 'Exausto'}
            </Button>
          </>
        )}
      </Sheet>

      {pad === 'damage' && (
        <NumberPad
          title={`Dano em ${name}`}
          note="Informe o total, já com modificador e condições."
          confirmLabel={(n) => `Aplicar ${n} de dano`}
          onClose={() => setPad(undefined)}
          onConfirm={(n) => {
            buzz()
            act(`${name}: ${n} de dano`, (s) => damage(s, figure.key, n))
            setPad(undefined)
            if (figure.kind !== 'hero' && n >= figure.hp) onClose()
          }}
        />
      )}
      {pad === 'heal' && (
        <NumberPad
          title={`Cura em ${name}`}
          note={poisoned ? 'Com Veneno, a cura só remove o veneno (e o ferimento).' : has('wound') ? 'A cura também remove o Ferimento.' : undefined}
          confirmLabel={(n) => (poisoned ? 'Remover o veneno' : `Curar ${n}`)}
          onClose={() => setPad(undefined)}
          onConfirm={(n) => {
            buzz()
            act(`${name}: cura ${n}`, (s) => healFigure(s, figure.key, n))
            setPad(undefined)
          }}
        />
      )}
      {pad === 'standee' && figure.kind === 'monster' && (
        <NumberPad
          title="Número da miniatura"
          initial={figure.standee}
          note="Se outra miniatura já usa o número, as duas trocam."
          min={1}
          confirmLabel={(n) => `Miniatura ${n}`}
          onClose={() => setPad(undefined)}
          onConfirm={(n) => {
            act(`${name}: miniatura ${n}`, (s) => changeStandee(s, figure.key, n))
            setPad(undefined)
            onClose()
          }}
        />
      )}
      {pad === 'summon' && figure.kind === 'monster' && summons.length > 0 && (
        <SummonMonster
          summoner={figure}
          summons={summons}
          onClose={() => setPad(undefined)}
          onDone={(key) => {
            onSummoned(key)
            setPad(undefined)
            onClose()
          }}
        />
      )}
      {pad === 'summon' && figure.kind === 'hero' && (
        <SummonForm
          onClose={() => setPad(undefined)}
          onDone={(summon) => {
            act(`${name}: invocou ${summon.name}`, (s) => addSummon(s, figure.key, summon, newId().slice(0, 8)))
            setPad(undefined)
            onClose()
          }}
        />
      )}
    </>
  )
}

/** A summon in its simple form: name and health from the card. It acts right before its summoner. */
function SummonForm({ onClose, onDone }: { onClose: () => void; onDone: (summon: { name: string; maxHp: number }) => void }) {
  const [name, setName] = useState('')
  const [hp, setHp] = useState(4)
  return (
    <Sheet
      title="Invocar"
      onClose={onClose}
      footer={
        <Button main onClick={() => onDone({ name: name.trim() || 'Invocação', maxHp: hp })}>
          Invocar
        </Button>
      }
    >
      <label className="flex flex-col gap-1">
        <span className="text-strong font-bold">Nome, como na carta</span>
        <input
          value={name}
          onChange={(event) => setName(event.target.value)}
          className="min-h-touch rounded-base border-2 border-outline bg-sunken px-3 text-body text-ink"
        />
      </label>
      <Stepper label="Vida" value={hp} min={1} max={99} onChange={setHp} />
      <p className="text-support text-ink-soft">Age logo antes de quem invocou, a partir da próxima rodada.</p>
    </Sheet>
  )
}
