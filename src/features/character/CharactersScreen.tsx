import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router'
import { campaignCharacters, currentCampaign } from '../../db/campaigns.ts'
import type { CharacterRow } from '../../db/database.ts'
import { canLevelUp, nextLevelXp, prosperityLevel, xpForLevel } from '../../rules/campaign.ts'
import { buttonClasses } from '../../ui/buttonClasses.ts'
import { Panel } from '../../ui/Panel.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { useCampaignGate } from '../campaign/content.ts'
import { useFollowing } from '../share/following.ts'
import { className } from './content.ts'

/** The characters of the current campaign (the one opened last). */
export function CharactersScreen() {
  const campaign = useLiveQuery(async () => (await currentCampaign()) ?? null)
  if (campaign === undefined) return null
  if (campaign === null) {
    return (
      <Screen title="Personagens">
        <Panel className="flex flex-col gap-3">
          <p className="text-body">Os personagens moram numa campanha. Crie a primeira na aba Campanha.</p>
          <Link to="/campanha" className={buttonClasses()}>
            Ir para a campanha
          </Link>
        </Panel>
      </Screen>
    )
  }
  return <CampaignCharacters campaignId={campaign.id} name={campaign.name} prosperity={prosperityLevel(campaign.prosperityMarks)} />
}

function CampaignCharacters({ campaignId, name, prosperity }: { campaignId: string; name: string; prosperity: number }) {
  const gate = useCampaignGate(campaignId)
  const following = useFollowing(campaignId)
  const active = useLiveQuery(() => campaignCharacters(campaignId), [campaignId])
  const retired = useLiveQuery(() => campaignCharacters(campaignId, 'retired'), [campaignId])
  if (!gate || !active || !retired) return null

  return (
    <Screen title="Personagens" subtitle={`${name} · prosperidade ${prosperity}`}>
      {active.length === 0 && <p className="text-body">Nenhum personagem ainda.{following ? '' : ' Crie o primeiro.'}</p>}
      {active.map((c) => (
        <CharacterCard key={c.id} character={c} classLabel={className(gate, c.classId)} prosperity={prosperity} />
      ))}
      {!following && (
        <Link to="/personagens/novo" className={buttonClasses({ variant: 'secondary' })}>
          Novo personagem
        </Link>
      )}
      {retired.length > 0 && (
        <Panel className="flex flex-col">
          <h2 className="font-display text-name font-bold">Aposentados</h2>
          <ul className="divide-y divide-line">
            {retired.map((c) => (
              <li key={c.id}>
                <Link to={`/personagens/${c.id}/aposentadoria`} className="flex min-h-touch items-center justify-between gap-3 py-2 text-ink">
                  <span className="min-w-0 text-body font-bold break-words">{c.name}</span>
                  <span className="shrink-0 text-support text-ink-soft">{[c.player, `nível ${c.level}`].filter(Boolean).join(' · ')}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </Screen>
  )
}

function CharacterCard({ character: c, classLabel, prosperity }: { character: CharacterRow; classLabel: string; prosperity: number }) {
  const next = nextLevelXp(c.level)
  const from = xpForLevel(c.level)
  const progress = next === undefined ? 1 : Math.min(1, (c.xp - from) / (next - from))
  const badge = canLevelUp(c.level, c.xp)
    ? { text: `Pode subir para o nível ${c.level + 1}`, strong: true }
    : c.level < prosperity
      ? { text: `Prosperidade ${prosperity}: pode ir ao nível ${prosperity}`, strong: false }
      : undefined
  return (
    <Link to={`/personagens/${c.id}`} className="flex flex-col gap-2 rounded-base bg-surface px-4 py-3 text-ink">
      <span className="flex items-baseline gap-2">
        <span className="min-w-0 flex-1 font-display text-name font-bold break-words">{c.name}</span>
        <span className="text-strong font-bold text-accent">Nível {c.level}</span>
      </span>
      <span className="text-support text-ink-soft">
        {[c.player, c.name === classLabel ? undefined : classLabel, next === undefined ? `${c.xp} XP` : `${c.xp} de ${next} XP`, `${c.gold} de ouro`]
          .filter(Boolean)
          .join(' · ')}
      </span>
      {badge ? (
        <span
          className={`self-start rounded-base px-3 py-1 text-support font-bold ${badge.strong ? 'bg-ink text-on-accent' : 'border-2 border-outline'}`}
        >
          {badge.text}
        </span>
      ) : (
        <span className="h-2 overflow-hidden rounded-full bg-sunken" aria-hidden="true">
          <span className="block h-2 bg-accent" style={{ width: `${Math.round(progress * 100)}%` }} />
        </span>
      )}
    </Link>
  )
}
