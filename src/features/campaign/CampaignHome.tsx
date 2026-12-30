import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { campaignCharacters, campaignCounts, deleteCampaign, getCampaign, openCampaign, updateCampaign } from '../../db/campaigns.ts'
import { campaignEvents } from '../../db/events.ts'
import { getShare } from '../../db/sync-store.ts'
import { useLiveStatus } from '../../sync/client.ts'
import { MAX_REPUTATION, MIN_REPUTATION, nextLevelXp, prosperityRange, reputationPriceChange } from '../../rules/campaign.ts'
import { Button } from '../../ui/Button.tsx'
import { buttonClasses } from '../../ui/buttonClasses.ts'
import { Candle } from '../../ui/Candle.tsx'
import { IconButton, MoreIcon } from '../../ui/icons.tsx'
import { HeroPanel, Panel } from '../../ui/Panel.tsx'
import { RoundLink, Screen } from '../../ui/Screen.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { useCampaignScenarios } from './content.ts'
import { useCampaignChests } from './useCampaignChests.ts'
import { SettingsIcon } from './icons.tsx'
import { ConnectionCandle } from '../share/ConnectionCandle.tsx'
import { useFollowing } from '../share/following.ts'
import { allWell, STATUS, statusLabel } from '../share/text.ts'
import { eventSituation } from './event-text.ts'
import { LinkBlock } from './LinkBlock.tsx'
import { campaignSubtitle } from './text.ts'
import { useOpenings } from './useOpenings.ts'
import { donorsLine, usePendingRun, useVisit } from './useVisit.ts'

/** One campaign: fight under way or scenarios to play, characters, prosperity and reputation. */
export function CampaignHome() {
  const { campaignId = '' } = useParams()
  const campaign = useLiveQuery(async () => (await getCampaign(campaignId)) ?? null, [campaignId])
  const counts = useLiveQuery(() => campaignCounts(campaignId), [campaignId])
  const characters = useLiveQuery(() => campaignCharacters(campaignId), [campaignId])
  const run = usePendingRun(campaignId)
  const [options, setOptions] = useState(false)
  const following = useFollowing(campaignId)
  // Opening a campaign makes it the current one (Personagens follows it).
  useEffect(() => {
    if (campaignId) void openCampaign(campaignId)
  }, [campaignId])

  if (campaign === null) {
    return (
      <Screen title="Campanha não encontrada" back={{ to: '/campanha', label: 'Todas as campanhas' }}>
        <p className="text-body">Ela pode ter sido apagada neste aparelho.</p>
      </Screen>
    )
  }
  if (!campaign || !counts || !characters || run === undefined) return null
  const ended = run?.state.phase === 'ended'

  return (
    <Screen
      title={campaign.name}
      subtitle={campaignSubtitle(counts.characters, counts.won)}
      actions={
        <>
          {following ? (
            <ConnectionCandle />
          ) : (
            <IconButton aria-label="Mais da campanha" className="bg-surface" onClick={() => setOptions(true)}>
              <MoreIcon />
            </IconButton>
          )}
          <RoundLink to="/configuracoes" label="Configurações">
            <SettingsIcon />
          </RoundLink>
        </>
      }
    >
      {run ? (
        <HeroPanel className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-display text-hero-name font-bold">Cenário {run.state.scenarioId}</h2>
            <span className="text-strong font-bold">{ended ? (run.state.outcome === 'victory' ? 'Vitória' : 'Derrota') : `Rodada ${run.state.round}`}</span>
          </div>
          <Link to="/combate" className={buttonClasses({ tone: 'ground' })}>
            {following ? (ended ? 'Ver o resultado' : 'Acompanhar o combate') : ended ? 'Aplicar à campanha' : 'Voltar ao combate'}
          </Link>
        </HeroPanel>
      ) : (
        <>
          <ScenariosBlock campaignId={campaignId} hero />
          <CityBlock campaignId={campaignId} />
        </>
      )}

      <Panel className="flex flex-col">
        {characters.length === 0 && following ? (
          <p className="py-2 text-support text-ink-soft">Nenhum personagem ainda.</p>
        ) : characters.length === 0 ? (
          <Link to="/personagens/novo" className="flex min-h-touch items-center text-body font-bold text-accent">
            Criar o primeiro personagem
          </Link>
        ) : (
          characters.map((c, index) => {
            const next = nextLevelXp(c.level)
            return (
              <div key={c.id} className={`flex items-center gap-3 py-2 ${index > 0 ? 'border-t border-line' : ''}`}>
                <div className="min-w-0 flex-1">
                  <p className="font-display text-name font-bold break-words">{c.name}</p>
                  <p className="text-support text-ink-soft">
                    Nível {c.level}, {next === undefined ? `${c.xp} XP` : `${c.xp} de ${next} XP`}
                  </p>
                </div>
                <span className="text-strong font-bold text-accent">{c.gold} de ouro</span>
              </div>
            )
          })
        )}
      </Panel>

      <Prosperity
        marks={campaign.prosperityMarks}
        onChange={following ? undefined : (marks) => void updateCampaign(campaignId, () => ({ prosperityMarks: marks }))}
      />

      <Reputation
        value={campaign.reputation}
        onChange={following ? undefined : (reputation) => void updateCampaign(campaignId, () => ({ reputation }))}
      />

      {run && <ScenariosBlock campaignId={campaignId} />}
      <EventsBlock campaignId={campaignId} />
      <OpeningsBlock campaignId={campaignId} />
      <ChestsBlock campaignId={campaignId} />
      <ShareBlock campaignId={campaignId} />

      {options && <CampaignOptions id={campaignId} name={campaign.name} onClose={() => setOptions(false)} />}
    </Screen>
  )
}

/** "Cenários: 3 para jogar". In the highlight when no fight is under way. */
function ScenariosBlock({ campaignId, hero = false }: { campaignId: string; hero?: boolean }) {
  const scenarios = useCampaignScenarios(campaignId)
  const following = useFollowing(campaignId)
  const to = `/campanha/${campaignId}/cenarios`
  if (!scenarios) return null
  const { rows } = scenarios
  const open = rows.filter((r) => r.situation === 'open').length
  const won = rows.filter((r) => r.situation === 'won').length
  const line = `${open} para jogar · ${won} ${won === 1 ? 'vencido' : 'vencidos'}`

  if (hero) {
    return (
      <HeroPanel className="flex flex-col gap-3">
        <div>
          <h2 className="font-display text-hero-name font-bold">Cenários</h2>
          <p className="text-support">{line}</p>
        </div>
        <div className={`grid gap-2 ${following ? '' : 'grid-cols-2'}`}>
          <Link to={to} className="inline-flex min-h-touch items-center justify-center rounded-base border-2 border-on-accent px-3 text-center text-strong font-bold text-on-accent">
            Ver cenários
          </Link>
          {!following && (
            <Link to={`/campanha/${campaignId}/combate`} className={buttonClasses({ tone: 'ground' })}>
              Começar combate
            </Link>
          )}
        </div>
      </HeroPanel>
    )
  }
  return <LinkBlock to={to} title="Cenários" line={line} />
}

/** "Na cidade", between two scenarios: what this visit still has, and what was done. */
function CityBlock({ campaignId }: { campaignId: string }) {
  const visit = useVisit(campaignId)
  if (!visit?.played) return null
  const event = !visit.city ? 'Falta o evento de cidade' : !visit.city.applied ? 'Falta aplicar o evento de cidade' : 'Evento de cidade resolvido'
  return <LinkBlock to={`/campanha/${campaignId}/cidade`} title="Na cidade" line={[event, donorsLine(visit.donors)].filter(Boolean).join(' · ')} />
}

/** "Eventos": the way to read a card, and what is still open. */
function EventsBlock({ campaignId }: { campaignId: string }) {
  const plays = useLiveQuery(() => campaignEvents(campaignId), [campaignId])
  if (!plays) return null
  const count = (situation: string) => plays.filter((p) => eventSituation(p) === situation).length
  const toApply = count('toApply')
  const line = [...(toApply > 0 ? [`${toApply} para aplicar`] : []), ...(count('waiting') > 0 ? ['Algo vale no próximo cenário'] : [])].join(' · ') || 'Da cidade e da estrada'
  return <LinkBlock to={`/campanha/${campaignId}/eventos`} title="Eventos" line={line} />
}

/** "Caixas e envelopes": how many can be opened now. */
function OpeningsBlock({ campaignId }: { campaignId: string }) {
  const openings = useOpenings(campaignId)
  if (!openings) return null
  const count = openings.pending.length
  return <LinkBlock to={`/campanha/${campaignId}/caixas`} title="Caixas e envelopes" line={count > 0 ? `${count} para abrir` : 'Nada para abrir agora'} {...(count > 0 ? { candle: 'strong' as const } : {})} />
}

/** "Baús": only how many are closed and how many still have to be applied. */
function ChestsBlock({ campaignId }: { campaignId: string }) {
  const chests = useCampaignChests(campaignId)
  if (!chests) return null
  const count = (situation: string) => chests.rows.filter((r) => r.situation === situation).length
  const closed = count('closed')
  const toApply = count('toApply')
  const line = [`${closed} ${closed === 1 ? 'fechado' : 'fechados'}`, ...(toApply > 0 ? [`${toApply} para aplicar`] : [])].join(' · ')
  return <LinkBlock to={`/campanha/${campaignId}/baus`} title="Baús" line={line} />
}

/** "Compartilhar", or how the shared campaign is doing. */
function ShareBlock({ campaignId }: { campaignId: string }) {
  const share = useLiveQuery(async () => (await getShare(campaignId)) ?? null, [campaignId])
  const live = useLiveStatus()
  const mine = live.campaignId === campaignId
  if (share === undefined) return null
  const line = !share ? 'Só neste aparelho' : share.ended ? 'Cópia parada' : mine ? statusLabel(live) : STATUS.connecting
  return <LinkBlock to={`/campanha/${campaignId}/compartilhar`} title={share && !share.ended ? 'Compartilhada' : 'Compartilhar'} line={line} live={mine && allWell(live)} />
}

/**
 * Prosperity in candles: one per mark of the current level. Tapping an unlit candle lights it and the ones before;
 * tapping a lit one puts it and the ones after out.
 */
function Prosperity({ marks, onChange }: { marks: number; onChange: ((marks: number) => void) | undefined }) {
  const { level, from, to } = prosperityRange(marks)
  const slots = to === undefined ? 0 : to - from
  const lit = marks - from
  const small = slots > 6
  return (
    <Panel className={`flex gap-3 ${small || (lit === 0 && marks > 0) ? 'flex-col' : 'items-center justify-between'}`}>
      <div className="min-w-0">
        <h2 className="font-display text-name font-bold">Prosperidade {level}</h2>
        <p className="text-support text-ink-soft">
          {to === undefined
            ? 'Nível máximo'
            : `Faltam ${to - marks} ${to - marks === 1 ? 'marca' : 'marcas'} para o nível ${level + 1}`}
        </p>
      </div>
      {slots > 0 && (
        <div className="flex shrink-0 flex-wrap gap-1" role="group" aria-label={`Marcas de prosperidade: ${lit} de ${slots}`}>
          {Array.from({ length: slots }, (_, i) => {
            const on = i < lit
            if (!onChange) {
              return (
                <span key={i} className="flex min-w-10 items-end justify-center">
                  <Candle state={on ? 'strong' : 'inert'} size={small ? 'connection' : 'mark'} />
                </span>
              )
            }
            return (
              <button
                key={i}
                type="button"
                aria-label={on ? `Apagar a marca ${i + 1}` : `Marcar ${i + 1}`}
                aria-pressed={on}
                onClick={() => onChange(from + (on ? i : i + 1))}
                className="flex min-h-touch min-w-10 items-end justify-center"
              >
                <Candle state={on ? 'strong' : 'inert'} size={small ? 'connection' : 'mark'} />
              </button>
            )
          })}
        </div>
      )}
      {onChange && lit === 0 && marks > 0 && (
        <Button variant="text" className="self-start" onClick={() => onChange(marks - 1)}>
          Tirar uma marca (volta ao nível {level - 1})
        </Button>
      )}
    </Panel>
  )
}

/** Reputation on a ruler from −20 to +20, with what it does to the shop prices. */
function Reputation({ value, onChange }: { value: number; onChange: ((value: number) => void) | undefined }) {
  const change = reputationPriceChange(value)
  const prices = change === 0 ? 'Preços normais na loja' : change < 0 ? `Itens ${-change} de ouro mais baratos` : `Itens ${change} de ouro mais caros`
  const shown = value > 0 ? `+${value}` : String(value)
  return (
    <Panel className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-display text-name font-bold">Reputação</h2>
        <span className="text-strong font-bold text-accent tabular-nums">{shown}</span>
      </div>
      {onChange && <input
        type="range"
        min={MIN_REPUTATION}
        max={MAX_REPUTATION}
        step={1}
        value={value}
        aria-label="Reputação"
        aria-valuetext={shown}
        onChange={(event) => onChange(Number(event.target.value))}
        className="min-h-touch w-full accent-accent"
      />}
      <p className="text-support text-ink-soft">{prices}</p>
    </Panel>
  )
}

/** Rename, and delete with a confirmation: it removes everything of the campaign. */
function CampaignOptions({ id, name, onClose }: { id: string; name: string; onClose: () => void }) {
  const navigate = useNavigate()
  const [confirming, setConfirming] = useState(false)
  const shared = useLiveQuery(async () => {
    const share = await getShare(id)
    return share !== undefined && !share.ended
  }, [id])
  return (
    <Sheet title="Campanha" onClose={onClose}>
      <label className="flex flex-col gap-1">
        <span className="text-body">Nome</span>
        <input
          defaultValue={name}
          onChange={(event) => {
            const next = event.target.value.trim()
            if (next) void updateCampaign(id, () => ({ name: next }))
          }}
          className="min-h-touch w-full rounded-base border-2 border-outline bg-sunken px-3 text-body text-ink"
        />
      </label>
      {shared ? (
        <p className="text-support text-ink-soft">Para apagar, primeiro saia do compartilhamento.</p>
      ) : confirming ? (
        <div role="group" aria-label="Apagar a campanha?" className="flex flex-col gap-2">
          <p className="text-body">Apagar “{name}” com personagens, cenários e combates? Não dá para desfazer.</p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" onClick={() => setConfirming(false)}>
              Cancelar
            </Button>
            <Button
              onClick={() => {
                void deleteCampaign(id).then(() => navigate('/campanha', { replace: true }))
              }}
            >
              Apagar
            </Button>
          </div>
        </div>
      ) : (
        <Button variant="secondary" onClick={() => setConfirming(true)}>
          Apagar campanha
        </Button>
      )}
    </Sheet>
  )
}
