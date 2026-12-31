import { useLiveQuery } from 'dexie-react-hooks'
import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { applyEnding, chooseEnding, undoEnding } from '../../db/ending.ts'
import type { EndingApplied, RunRow } from '../../db/database.ts'
import { db } from '../../db/database.ts'
import { archiveRun, reopenRun } from '../../db/runs.ts'
import type { Gate } from '../../reveal/index.ts'
import { prosperityLevel } from '../../rules/campaign.ts'
import { chestNeedsOwner, goldShares, isCasual, NOBODY, rewardCopies } from '../../rules/ending.ts'
import { BackButton } from '../../ui/BackLink.tsx'
import { Button } from '../../ui/Button.tsx'
import { HeroPanel, Panel } from '../../ui/Panel.tsx'
import { Segmented } from '../../ui/Segmented.tsx'
import { StickyFooter } from '../../ui/StickyFooter.tsx'
import { characterChanges } from '../campaign/changes.ts'
import { useCampaignScenarios } from '../campaign/content.ts'
import { entityId } from '../../sync/wire.ts'
import { useFollowing } from '../share/following.ts'
import { useOnce } from '../share/useOnce.ts'
import { ExportBackup } from '../settings/ExportBackup.tsx'
import { chestLines } from './chest-text.ts'
import { endingPlan, endingView, itemName, rewardLines, tableSteps, type EndingView } from './ending-content.ts'
import { Stepper } from './Stepper.tsx'

/**
 * The end of a campaign fight. Victory: what each hero earned and their battle goals, then the rewards and the
 * choices left. Defeat: one screen. Then what changed in the campaign, which can be taken back.
 * `oneOff`: a one-off fight the table is about to apply to this campaign. If the campaign could not play the scenario,
 * or already won it, it is casual mode: a single screen, without the scenario's rewards.
 */
export function CampaignEnding({ run, campaignId, gate, oneOff }: { run: RunRow; campaignId: string; gate: Gate; oneOff?: { campaignName: string; onBack: () => void } }) {
  const scenarios = useCampaignScenarios(campaignId)
  const [step, setStep] = useState<'results' | 'rewards'>('results')
  const once = useOnce(run.campaignId)
  if (!scenarios) return null
  const campaignGate = scenarios.gate
  if (run.applied) return <Applied run={run} applied={run.applied} campaignId={campaignId} gate={campaignGate} />

  const { scenarioId } = run.state
  const situation = scenarios.rows.find((r) => r.id === scenarioId)?.situation
  const casual = isCasual(oneOff !== undefined, situation)
  const view = endingView(run, gate, casual)
  const victory = run.state.outcome === 'victory'
  const apply = () => {
    const listed = campaignGate.listScenarios().map((s) => s.id)
    void once.run(entityId.run(run.id), 'apply', () => applyEnding(run.id, { ...endingPlan(run, gate, view, listed), casual, ...(oneOff ? { into: campaignId } : {}) }))
  }
  const { missing } = view.ending
  const applyButton = (
    <>
      {once.error && (
        <p role="alert" className="text-body font-bold">
          {once.error}
        </p>
      )}
      <Button main tone="ink" disabled={missing > 0 || once.busy} onClick={apply}>
      {missing > 0 ? `Falta${missing > 1 ? 'm' : ''} ${missing} ${missing > 1 ? 'escolhas' : 'escolha'}` : once.busy ? 'Aplicando…' : 'Aplicar à campanha'}
      </Button>
    </>
  )
  const reopen = oneOff ? <BackButton label="Não aplicar" onClick={oneOff.onBack} /> : <BackButton label="Voltar ao combate" onClick={() => void reopenRun(run.id)} />
  const why = situation === 'won' ? 'Este cenário já foi vencido nesta campanha.' : situation === 'blocked' ? 'Nesta campanha, falta cumprir um requisito para jogar este cenário.' : 'Este cenário ainda não está liberado nesta campanha.'
  const warning = casual ? `${why} No modo casual, valem só XP, ouro${victory ? ', marcas' : ''} e baús.` : undefined
  const heading = (
    <HeroPanel>
      <h1 className="font-display text-title font-bold">{victory ? 'Vitória' : 'Derrota'}</h1>
      <p className="text-support font-bold">
        Cenário {scenarioId}, nível {run.state.level}.{oneOff ? ` Vai para ${oneOff.campaignName}.` : victory || casual ? '' : ' Dá para tentar de novo.'}
      </p>
      {warning && <p className="pt-1 text-support">{warning}</p>}
    </HeroPanel>
  )

  if (!victory || casual) {
    return (
      <Frame footer={applyButton}>
        {reopen}
        {heading}
        <Results run={run} view={view} />
        <Chests run={run} view={view} gate={gate} />
        {!victory && <p className="text-support text-ink-soft">Na derrota não há XP bônus, recompensas nem marcas de objetivo.</p>}
        {casual && situation === undefined && (
          <p className="text-support text-ink-soft">Se vocês já liberaram este cenário, registrem em Cenários da campanha antes de aplicar: aí ele vale por inteiro.</p>
        )}
      </Frame>
    )
  }
  if (step === 'results') {
    return (
      <Frame
        footer={
          <Button main onClick={() => setStep('rewards')}>
            Ver recompensas
          </Button>
        }
      >
        {reopen}
        {heading}
        <Results run={run} view={view} />
      </Frame>
    )
  }
  return (
    <Frame footer={applyButton}>
      <BackButton label="Voltar aos resultados" onClick={() => setStep('results')} />
      <h1 className="font-display text-title font-medium">Recompensas</h1>
      <Rewards view={view} />
      <RewardChoices run={run} view={view} />
      <Chests run={run} view={view} gate={gate} />
    </Frame>
  )
}

function Frame({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col">
      <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-3 px-screen pt-4 pb-6">{children}</div>
      {footer && <StickyFooter>{footer}</StickyFooter>}
    </div>
  )
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

function Results({ run, view }: { run: RunRow; view: EndingView }) {
  const victory = run.state.outcome === 'victory'
  return view.results.map((r) => {
    const name = view.names.get(r.id) ?? ''
    const chestGold = r.gold - r.coinGold
    return (
      <Panel key={r.id} className="flex flex-col gap-1">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="min-w-0 font-display text-name font-bold break-words">{name}</h2>
          <span className="shrink-0 text-strong font-bold text-accent">+{r.totalXp} XP</span>
        </div>
        <p className="text-support text-ink-soft">
          {r.bonusXp > 0 && `${r.xp} de XP e ${r.bonusXp} de bônus. `}
          {plural(r.coins, 'moeda', 'moedas')} = {r.coinGold} de ouro{chestGold > 0 ? `, mais ${chestGold} de baús` : ''}.
        </p>
        {victory && (
          <>
            <h3 className="pt-1 text-support font-bold">Objetivo de batalha</h3>
            <Segmented
              label={`Objetivo de batalha de ${name}`}
              options={[
                { value: '0', label: 'Não cumpriu' },
                { value: '1', label: '1 marca' },
                { value: '2', label: '2 marcas' },
              ]}
              value={String(run.choices?.marks[r.id] ?? 0)}
              onChange={(n) => void chooseEnding(run.id, (c) => ({ marks: { ...c.marks, [r.id]: Number(n) } }))}
              optionClassName="bg-ground text-ink text-support"
            />
          </>
        )}
      </Panel>
    )
  })
}

function Rewards({ view }: { view: EndingView }) {
  const lines = view.rewards ? rewardLines(view.rewards) : []
  const steps = view.rewards ? tableSteps(view.rewards) : []
  const blocks = view.rewards?.blocks ?? []
  return (
    <>
      <HeroPanel className="flex flex-col gap-1">
        <h2 className="text-strong font-bold">O cenário deu</h2>
        {lines.length === 0 ? (
          <p className="text-body font-bold">Nada além do XP e do ouro de cada um.</p>
        ) : (
          <ul className="flex flex-col gap-1 text-body font-bold">
            {lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        )}
      </HeroPanel>
      {(steps.length > 0 || blocks.length > 0) && (
        <Panel className="flex flex-col gap-1.5">
          <h2 className="font-display text-name font-bold">Na mesa</h2>
          {steps.map((line) => (
            <p key={line} className="text-body">
              {line}
            </p>
          ))}
          {blocks.length > 0 && (
            <p className="text-body">
              {blocks.length === 1 ? 'Fica bloqueado o cenário' : 'Ficam bloqueados os cenários'} {blocks.join(', ')}.
            </p>
          )}
        </Panel>
      )}
    </>
  )
}

/** Only what the table has to decide. With one hero there is nothing to choose. */
function RewardChoices({ run, view }: { run: RunRow; view: EndingView }) {
  const rewards = view.rewards?.rewards
  const keys = view.results.map((r) => r.id)
  if (!rewards || !view.rewards) return null
  const copies = keys.length > 1 ? rewardCopies(rewards.items) : []
  const total = keys.length > 1 ? Number(rewards.collectiveGold ?? 0) : 0
  const locations = (rewards.chooseLocation as string[] | undefined) ?? []
  if (copies.length === 0 && total === 0 && locations.length === 0) return null
  const shares = goldShares(total, keys, run.choices?.gold)
  const left = total - Object.values(shares).reduce((a, b) => a + b, 0)

  return (
    <Panel className="flex flex-col gap-3">
      <h2 className="font-display text-name font-bold">Vocês escolhem</h2>
      {copies.map(({ key, item }) => {
        const name = itemName(view.rewards!.items, item)
        return (
          <div key={key} className="flex flex-col gap-2">
            <h3 className="text-body font-bold">Quem fica com {name}?</h3>
            <HeroChoice
              label={`Quem fica com ${name}, cópia ${key.split('#')[1]}`}
              view={view}
              value={run.choices?.loot[key]}
              onChange={(hero) => void chooseEnding(run.id, (c) => ({ loot: { ...c.loot, [key]: hero } }))}
            />
          </div>
        )
      })}
      {total > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="text-body font-bold">Como dividir {total} de ouro?</h3>
          {keys.map((key) => (
            <Stepper
              key={key}
              label={view.names.get(key) ?? ''}
              value={shares[key] ?? 0}
              min={0}
              max={(shares[key] ?? 0) + Math.max(0, left)}
              onChange={(n) => void chooseEnding(run.id, (c) => ({ gold: { ...goldShares(total, keys, c.gold), [key]: n } }))}
            />
          ))}
          <p className="text-support text-ink-soft" role="status">
            {left === 0 ? 'Tudo dividido. Diminua de alguém para dar a outro.' : `Falta dividir ${left} de ouro.`}
          </p>
        </div>
      )}
      {locations.length > 0 && (
        <div className="flex flex-col gap-2">
          <h3 className="text-body font-bold">Qual cenário vocês liberam?</h3>
          <Segmented
            label="Qual cenário liberar"
            options={locations.map((id) => ({ value: id, label: `Cenário ${id}` }))}
            value={run.choices?.location ?? ''}
            onChange={(location) => void chooseEnding(run.id, () => ({ location }))}
            optionClassName="bg-ground text-ink"
          />
        </div>
      )}
    </Panel>
  )
}

/** The chests opened in this fight: they reach the campaign with the ending. */
function Chests({ run, view, gate }: { run: RunRow; view: EndingView; gate: Gate }) {
  return view.chests.map((chest) => {
    const content = gate.chest(chest.id)
    if (content.locked) return null
    const owner = chest.applied && chest.owner !== undefined ? view.names.get(chest.owner) : undefined
    return (
      <Panel key={chest.id} className="flex flex-col gap-2">
        <h2 className="font-display text-name font-bold">Baú {chest.id}, aberto no combate</h2>
        {chestLines(content.content).map((line) => (
          <p key={line} className="text-body">
            {line}
          </p>
        ))}
        {owner !== undefined && <p className="text-support font-bold text-accent">Para {owner}</p>}
        {chestNeedsOwner(chest) && (
          <>
            <h3 className="text-body font-bold">Quem abriu?</h3>
            <HeroChoice
              label={`Quem abriu o baú ${chest.id}`}
              view={view}
              nobody
              value={run.choices?.chests[chest.id]}
              onChange={(hero) => void chooseEnding(run.id, (c) => ({ chests: { ...c.chests, [chest.id]: hero } }))}
            />
          </>
        )}
      </Panel>
    )
  })
}

function HeroChoice({ label, view, value, onChange, nobody = false }: { label: string; view: EndingView; value: string | undefined; onChange: (key: string) => void; nobody?: boolean }) {
  const only = view.results.length === 1 ? view.results[0]?.id : undefined
  return (
    <Segmented
      label={label}
      columns={2}
      options={[
        ...view.results.map((r) => ({ value: r.id, label: view.names.get(r.id) ?? '' })),
        ...(nobody ? [{ value: NOBODY, label: 'Ninguém da lista' }] : []),
      ]}
      value={value ?? only ?? ''}
      onChange={onChange}
      optionClassName="bg-ground text-ink"
    />
  )
}

/** What the ending changed, from the record kept with the fight. */
function Applied({ run, applied, campaignId, gate }: { run: RunRow; applied: EndingApplied; campaignId: string; gate: Gate }) {
  const navigate = useNavigate()
  const following = useFollowing(campaignId)
  const once = useOnce(run.campaignId)
  const [refused, setRefused] = useState(false)
  const names = useLiveQuery(async () => new Map((await db.characters.where('campaignId').equals(campaignId).toArray()).map((c) => [c.id, c.name])), [campaignId])
  if (!names) return null
  const { campaignBefore: was, campaignAfter: is } = applied
  const level = prosperityLevel(is.prosperityMarks)
  const itemLabel = (id: string) => {
    const item = gate.item(id)
    return item.locked ? `item ${id}` : item.content.label
  }
  const people = characterChanges(applied, itemLabel)
  const victory = run.state.outcome === 'victory'

  const leave = async () => {
    await archiveRun(run.id)
    await navigate(`/campanha/${campaignId}`)
  }

  return (
    <Frame
      footer={
        !following && <>
          <Button main onClick={() => void leave()}>
            Ir para a campanha
          </Button>
          <Button variant="text" disabled={once.busy} onClick={() => void once.run(entityId.run(run.id), 'undo', () => undoEnding(run.id)).then((done) => setRefused(done === false))}>
            {run.campaignId === undefined ? 'Desfazer: não aplicar' : 'Desfazer: ainda não terminou'}
          </Button>
        </>
      }
    >
      <HeroPanel>
        <h1 className="font-display text-hero-name font-bold">Campanha atualizada</h1>
        <p className="text-support font-bold">
          Cenário {run.state.scenarioId} {applied.casual ? 'no modo casual, sem as recompensas dele' : victory ? 'vencido' : 'perdido, e continua disponível'}
        </p>
      </HeroPanel>
      {once.error && (
        <p role="alert" className="text-body font-bold">
          {once.error}
        </p>
      )}
      {refused && (
        <p role="status" className="text-support">
          Não dá mais para desfazer: algum personagem ou a campanha mudou depois. Ajuste direto na ficha.
        </p>
      )}
      <Panel className="flex flex-col">
        <h2 className="font-display text-name font-bold">O que mudou</h2>
        {people.map((p) => (
          <div key={p.id} className="border-b border-line py-2 last:border-b-0">
            <p className="text-body font-bold">{names.get(p.id)}</p>
            <p className="text-support text-ink-soft">{p.line}</p>
            {p.sold.length > 0 && <p className="text-support text-ink-soft">Vendido na hora: {p.sold.join(', ')}</p>}
            {p.levelUp && <p className="text-support font-bold text-accent">Já pode subir para o nível {p.levelUp}</p>}
          </div>
        ))}
        {is.reputation !== was.reputation && (
          <p className="py-2 text-body">
            Reputação: {was.reputation} → {is.reputation}
          </p>
        )}
        {is.prosperityMarks !== was.prosperityMarks && (
          <p className="py-2 text-body">
            Marcas de prosperidade: {was.prosperityMarks} → {is.prosperityMarks}
            {level > prosperityLevel(was.prosperityMarks) && `. A cidade chegou ao nível ${level}: há itens novos na loja`}
          </p>
        )}
      </Panel>
      {applied.newScenarios.length > 0 && (
        <Panel className="flex flex-col">
          <h2 className="font-display text-name font-bold">Novos cenários</h2>
          {applied.newScenarios.map((id) => {
            const scenario = gate.scenario(id)
            return (
              <p key={id} className="border-b border-line py-2 text-body font-bold last:border-b-0">
                {id}. {scenario.locked ? 'Cenário' : scenario.content.name}
              </p>
            )
          })}
        </Panel>
      )}
      {!following && (
        <Panel className="flex flex-col gap-2">
          <h2 className="text-strong font-bold">Guarde uma cópia</h2>
          <ExportBackup variant="secondary" />
        </Panel>
      )}
    </Frame>
  )
}
