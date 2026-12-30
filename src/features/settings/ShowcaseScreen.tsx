import { useState } from 'react'
import { CONDITION_LABELS, type ConditionId } from '../../content/glossary.ts'
import { ELEMENTS, INERT_BOARD, nextElementStateOnTap, waneAll, type ElementBoard } from '../../rules/elements.ts'
import { Button } from '../../ui/Button.tsx'
import { Candle } from '../../ui/Candle.tsx'
import { ChestArt } from '../../ui/ChestArt.tsx'
import { Chip } from '../../ui/Chip.tsx'
import { ConditionRow } from '../../ui/ConditionIcon.tsx'
import { ElementCandle } from '../../ui/ElementCandle.tsx'
import { FoeTile } from '../../ui/FoeTile.tsx'
import { HoldToReveal } from '../../ui/HoldToReveal.tsx'
import { HpControl } from '../../ui/HpControl.tsx'
import { HeroPanel, Panel } from '../../ui/Panel.tsx'
import { Screen } from '../../ui/Screen.tsx'

/**
 * A playground with every component from docs/design.md, to try them on the phone.
 * Uses only starting content and made-up numbers. Nothing here is saved.
 */
export function ShowcaseScreen() {
  const [hp, setHp] = useState(7)
  const [poisoned, setPoisoned] = useState(true)
  const [foes, setFoes] = useState([
    { number: 2, rank: 'elite' as const, hp: 7, maxHp: 9 },
    { number: 1, rank: 'normal' as const, hp: 6, maxHp: 6 },
    { number: 4, rank: 'normal' as const, hp: 3, maxHp: 6 },
  ])
  const [opened, setOpened] = useState<number | null>(null)
  const [elements, setElements] = useState<ElementBoard>(INERT_BOARD)
  const [revealed, setRevealed] = useState(false)
  const [holding, setHolding] = useState(false)

  return (
    <Screen title="Vitrine" subtitle="Componentes de exemplo. Nada aqui é salvo." back={{ to: '/configuracoes', label: 'Voltar às configurações' }}>
      <HeroPanel className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-display text-hero-name font-bold">Bruto</h2>
          <span className="text-strong font-bold">Iniciativa 18</span>
        </div>
        <HpControl
          name="Bruto"
          size="turn"
          value={hp}
          max={10}
          onChange={(delta) => setHp((value) => Math.min(10, Math.max(0, value + delta)))}
          atZero={
            <div className="grid grid-cols-2 gap-2">
              <Button tone="ground">Exausto</Button>
              <Button variant="secondary" className="border-on-accent text-on-accent" onClick={() => setHp(1)}>
                Voltar a 1
              </Button>
            </div>
          }
        />
        <div className="flex flex-wrap gap-2">
          <Chip on={poisoned} tone="poison" onHero aria-pressed={poisoned} onClick={() => setPoisoned((value) => !value)}>
            {CONDITION_LABELS.poison}
          </Chip>
          <Chip onHero>XP 4</Chip>
          <Chip onHero>Moedas 2</Chip>
        </div>
      </HeroPanel>

      <Panel className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-display text-name font-medium">Guarda Bandido</h2>
          <span className="text-strong font-bold text-accent">Iniciativa 30</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {foes.map((foe, index) => (
            <FoeTile
              key={foe.number}
              {...foe}
              onChange={(delta) => setFoes((list) => list.map((item, i) => (i === index ? { ...item, hp: item.hp + delta } : item)))}
              onOpen={() => setOpened(foe.number)}
            />
          ))}
        </div>
        {opened !== null && (
          <p className="text-support text-ink-soft" role="status">
            Tocou no meio do {opened}: aqui abre o menu com condições, dano e atributos.
          </p>
        )}
      </Panel>

      <Panel className="flex flex-col gap-3">
        <h2 className="font-display text-name font-medium">Tecelã Arcana</h2>
        <div className="flex flex-wrap gap-2">
          <Chip>XP 2</Chip>
          <Chip>Moedas 0</Chip>
        </div>
        <ConditionRow ids={Object.keys(CONDITION_LABELS) as ConditionId[]} onOpen={() => {}} />
      </Panel>

      <section aria-label="Elementos" className="flex flex-col gap-2">
        <div className="flex justify-between">
          {ELEMENTS.map((id) => (
            <ElementCandle
              key={id}
              element={id}
              state={elements[id]}
              onTap={() => setElements((board) => ({ ...board, [id]: nextElementStateOnTap(board[id]) }))}
            />
          ))}
        </div>
        <Button variant="secondary" onClick={() => setElements(waneAll)}>
          Fim da rodada: diminuir todos
        </Button>
      </section>

      <Panel className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-name font-medium">Prosperidade 1</h2>
          <p className="text-support text-ink-soft">Marcas como velas</p>
        </div>
        <div className="flex gap-1">
          <Candle size="mark" state="strong" label="Marca conquistada" />
          <Candle size="mark" state="strong" label="Marca conquistada" />
          <Candle size="mark" state="inert" label="Falta conquistar" />
          <Candle size="mark" state="inert" label="Falta conquistar" />
        </div>
      </Panel>

      <Panel className="flex items-center gap-3">
        <Candle size="connection" state="strong" color="var(--color-live)" label="Ao vivo" />
        <span className="text-strong font-bold">Ao vivo</span>
        <Candle size="connection" state="inert" label="Sem internet" />
        <span className="text-support text-ink-soft">Sem internet</span>
      </Panel>

      <div className="flex flex-col gap-2">
        <Button>Principal</Button>
        <Button tone="ink">Principal em cera</Button>
        <Button variant="secondary">Secundário</Button>
        <Button variant="text" className="self-start">
          Texto
        </Button>
      </div>

      <Panel className="flex flex-col gap-3">
        <h2 className="font-display text-name font-medium">Baú 7</h2>
        <ChestArt state={revealed ? 'open' : holding ? 'opening' : 'closed'} className="max-w-[220px]" />
        {revealed ? (
          <>
            <p className="text-body">Revelado. Aqui aparece o conteúdo.</p>
            <Button variant="text" className="self-start" onClick={() => setRevealed(false)}>
              Desfazer
            </Button>
          </>
        ) : (
          <HoldToReveal label="Segure para abrir" question="Abrir o baú 7?" onReveal={() => setRevealed(true)} onHoldChange={setHolding} />
        )}
      </Panel>

      <Button main className="mt-2">
        Encerrar turno do Bruto
      </Button>
    </Screen>
  )
}
