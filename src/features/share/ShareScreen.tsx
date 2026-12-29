import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { useParams } from 'react-router'
import { getCampaign } from '../../db/campaigns.ts'
import type { ShareRow } from '../../db/database.ts'
import { endShare, getShare } from '../../db/sync-store.ts'
import { leaveCampaign, removeMember, shareCampaign, stopSharing, watchMembers, type ShareResult } from '../../sync/client.ts'
import type { InviteRole, Member } from '../../sync/types.ts'
import { Button } from '../../ui/Button.tsx'
import { HeroPanel, Panel } from '../../ui/Panel.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { StickyFooter } from '../../ui/StickyFooter.tsx'
import { ConnectionCandle } from './ConnectionCandle.tsx'
import { NameField } from './NameField.tsx'
import { QrCode } from './QrCode.tsx'
import { FAILURE, inviteLink, ROLE_LINE, seenLine } from './text.ts'

/** Sharing a campaign: start, invite, who is in it, stop. A guest sees only their role and how to leave. */
export function ShareScreen() {
  const { campaignId = '' } = useParams()
  const campaign = useLiveQuery(async () => (await getCampaign(campaignId)) ?? null, [campaignId])
  const share = useLiveQuery(async () => (await getShare(campaignId)) ?? null, [campaignId])
  const back = { to: `/campanha/${campaignId}`, label: 'Voltar à campanha' }
  if (campaign === undefined || share === undefined) return null
  if (campaign === null) {
    return (
      <Screen title="Campanha não encontrada" back={{ to: '/campanha', label: 'Todas as campanhas' }}>
        {null}
      </Screen>
    )
  }
  if (share === null) return <Start campaignId={campaignId} back={back} />
  if (share.ended) return <Ended share={share} back={back} />
  return share.role === 'owner' ? <Owner share={share} campaignName={campaign.name} back={back} /> : <Guest share={share} back={back} />
}

type Back = { to: string; label: string }

/** One action at a time, with what went wrong in words. */
function useAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const run = async <T,>(work: Promise<ShareResult<T>>): Promise<T | undefined> => {
    setBusy(true)
    setError('')
    const result = await work
    setBusy(false)
    if (result.ok) return result.value
    setError(FAILURE[result.reason])
    return undefined
  }
  return { busy, error, run }
}

const ErrorLine = ({ children }: { children: string }) =>
  children ? (
    <p role="alert" className="text-body font-bold">
      {children}
    </p>
  ) : null

function Start({ campaignId, back }: { campaignId: string; back: Back }) {
  const [name, setName] = useState('')
  const { busy, error, run } = useAction()
  return (
    <>
      <Screen title="Compartilhar" back={back}>
        <HeroPanel className="flex flex-col gap-1">
          <h2 className="font-display text-hero-name font-bold">A mesa toda na mesma campanha</h2>
          <p className="text-body">Cada toque em um celular aparece nos outros. Sem conta nem senha.</p>
        </HeroPanel>
        <NameField value={name} onChange={setName} />
        <Panel className="flex flex-col gap-1">
          <h2 className="font-display text-name font-bold">O que vai para a internet</h2>
          <p className="text-support text-ink-soft">A campanha, os personagens, os nomes dos jogadores, as anotações e os combates.</p>
          <p className="text-support text-ink-soft">Fica guardado no Firebase, do Google. Só vê quem tiver um convite seu.</p>
        </Panel>
        <Panel className="flex flex-col gap-1">
          <h2 className="font-display text-name font-bold">O que fica só neste aparelho</h2>
          <p className="text-support text-ink-soft">Missões pessoais, as preferências do app e as outras campanhas.</p>
        </Panel>
      </Screen>
      <StickyFooter>
        <ErrorLine>{error}</ErrorLine>
        <Button main tone="ink" disabled={busy || !name.trim()} onClick={() => void run(shareCampaign(campaignId, name.trim()))}>
          {busy ? 'Compartilhando…' : 'Começar a compartilhar'}
        </Button>
      </StickyFooter>
    </>
  )
}

function useMembers(remoteId: string): Member[] | undefined {
  const [members, setMembers] = useState<Member[]>()
  useEffect(() => watchMembers(remoteId, setMembers), [remoteId])
  return members
}

function Owner({ share, campaignName, back }: { share: ShareRow; campaignName: string; back: Back }) {
  const [role, setRole] = useState<InviteRole>('viewer')
  const [removing, setRemoving] = useState<Member>()
  const [stopping, setStopping] = useState(false)
  const [copied, setCopied] = useState('')
  const { busy, error, run } = useAction()
  const members = useMembers(share.remoteId)
  const link = share.invites && inviteLink(share.invites[role])

  const copy = async () => {
    if (!link) return
    try {
      await navigator.clipboard.writeText(link)
      setCopied('Convite copiado.')
    } catch {
      setCopied('Não deu para copiar. Use o código ou "Enviar convite".')
    }
  }
  const send = async () => {
    if (!link) return
    if (!navigator.share) return copy()
    try {
      await navigator.share({ title: campaignName, text: `Convite para ${campaignName} no Candlehaven`, url: link })
    } catch {
      // Closed the phone's share panel: nothing to say.
    }
  }

  return (
    <Screen title="Compartilhar" back={back} actions={<ConnectionCandle />}>
      {link ? (
        <>
          <fieldset className="flex flex-col gap-2">
            <legend className="pb-2 text-strong font-bold">Quem receber o convite vai</legend>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(9.5rem,1fr))] gap-2">
              <RoleOption name="Acompanhar" line="Vê tudo, não muda nada" on={role === 'viewer'} onChange={() => setRole('viewer')} />
              <RoleOption name="Jogar junto" line="Também muda a campanha" on={role === 'player'} onChange={() => setRole('player')} />
            </div>
          </fieldset>
          <HeroPanel className="flex flex-wrap items-center gap-4">
            <QrCode text={link} label="Código do convite" />
            <div className="min-w-[8rem] flex-1">
              <h2 className="font-display text-name font-bold">Está na mesa?</h2>
              <p className="text-body">Aponte a câmera do outro celular.</p>
            </div>
          </HeroPanel>
          <div className="grid grid-cols-2 gap-2">
            <Button tone="ink" onClick={() => void send()}>
              Enviar convite
            </Button>
            <Button variant="secondary" onClick={() => void copy()}>
              Copiar
            </Button>
          </div>
          {copied && (
            <p role="status" className="text-support font-bold">
              {copied}
            </p>
          )}
          <p className="text-support text-ink-soft">Quem entra vê tudo o que a mesa já descobriu.</p>
        </>
      ) : (
        <p className="text-body">O compartilhamento está sendo encerrado. Toque em "Parar de compartilhar" para terminar.</p>
      )}
      <Panel>
        <h2 className="sr-only">Quem está na campanha</h2>
        {members === undefined || members.length === 0 ? (
          <p className="py-2 text-support text-ink-soft">Buscando quem está na campanha…</p>
        ) : (
          members.map((m) => (
            <div key={m.uid} className="flex min-h-touch items-center gap-3 border-b border-line py-2 last:border-b-0">
              <div className="min-w-0 flex-1">
                <p className="font-display text-name font-bold break-words">{m.name}</p>
                <p className="text-support text-ink-soft">{m.uid === share.uid ? 'Você. Criou a campanha' : `${ROLE_LINE[m.role]}. ${seenLine(m.seenAt)}`}</p>
              </div>
              {m.uid !== share.uid && (
                <Button variant="text" aria-label={`Remover ${m.name}`} onClick={() => setRemoving(m)}>
                  Remover
                </Button>
              )}
            </div>
          ))
        )}
      </Panel>
      <Button variant="secondary" onClick={() => setStopping(true)}>
        Parar de compartilhar
      </Button>

      {removing && (
        <Sheet
          title={`Remover ${removing.name}?`}
          onClose={() => setRemoving(undefined)}
          footer={
            <div className="flex flex-col gap-2">
              <ErrorLine>{error}</ErrorLine>
              <Button main disabled={busy} onClick={() => void run(removeMember(share, removing).then((r) => (r.ok ? { ok: true as const, value: true } : r))).then((done) => done && setRemoving(undefined))}>
                {busy ? 'Removendo…' : `Remover ${removing.name}`}
              </Button>
              <Button variant="secondary" onClick={() => setRemoving(undefined)}>
                Cancelar
              </Button>
            </div>
          }
        >
          <p className="text-body">{removing.name} para de receber o que acontecer na campanha a partir de agora.</p>
          <p className="text-support text-ink-soft">A cópia que já está no celular dessa pessoa fica lá, parada.</p>
          <p className="text-support text-ink-soft">O convite que ela usou muda. Quem ainda não entrou por ele vai precisar do novo.</p>
        </Sheet>
      )}
      {stopping && (
        <Sheet
          title="Parar de compartilhar?"
          onClose={() => setStopping(false)}
          footer={
            <div className="flex flex-col gap-2">
              <ErrorLine>{error}</ErrorLine>
              <Button main disabled={busy} onClick={() => void run(stopSharing(share))}>
                {busy ? 'Encerrando…' : 'Parar de compartilhar'}
              </Button>
              <Button variant="secondary" onClick={() => setStopping(false)}>
                Cancelar
              </Button>
            </div>
          }
        >
          <p className="text-body">A campanha é apagada da internet e os convites deixam de valer.</p>
          <p className="text-support text-ink-soft">Ela continua inteira neste aparelho. As outras pessoas ficam com uma cópia parada.</p>
        </Sheet>
      )}
    </Screen>
  )
}

function RoleOption({ name, line, on, onChange }: { name: string; line: string; on: boolean; onChange: () => void }) {
  return (
    <label className={`flex min-h-touch flex-col rounded-base border-2 bg-surface px-3 py-2 has-focus-visible:outline-2 has-focus-visible:outline-accent ${on ? 'border-ink' : 'border-transparent'}`}>
      <input type="radio" name="role" className="sr-only" checked={on} onChange={onChange} />
      <span className="font-display text-name font-bold">{name}</span>
      <span className="text-support text-ink-soft">{line}</span>
    </label>
  )
}

function Guest({ share, back }: { share: ShareRow; back: Back }) {
  const { busy, error, run } = useAction()
  const members = useMembers(share.remoteId)
  return (
    <Screen title="Compartilhada" back={back} actions={<ConnectionCandle />}>
      <Panel>
        <h2 className="font-display text-name font-bold">{ROLE_LINE[share.role]}</h2>
        <p className="text-support text-ink-soft">
          {share.role === 'player' ? 'O que você muda aparece para todos.' : 'Você vê tudo o que acontece, sem mudar nada.'}
        </p>
      </Panel>
      {members && members.length > 0 && (
        <Panel>
          <h2 className="sr-only">Quem está na campanha</h2>
          {members.map((m) => (
            <div key={m.uid} className="border-b border-line py-2 last:border-b-0">
              <p className="font-display text-name font-bold break-words">{m.name}</p>
              <p className="text-support text-ink-soft">{m.uid === share.uid ? 'Você' : m.role === 'owner' ? 'Criou a campanha' : ROLE_LINE[m.role]}</p>
            </div>
          ))}
        </Panel>
      )}
      <ErrorLine>{error}</ErrorLine>
      <Button variant="secondary" disabled={busy} onClick={() => void run(leaveCampaign(share))}>
        {busy ? 'Saindo…' : 'Sair do compartilhamento'}
      </Button>
      <p className="text-support text-ink-soft">A campanha continua neste aparelho, como uma cópia parada. Para voltar, use o convite.</p>
    </Screen>
  )
}

function Ended({ share, back }: { share: ShareRow; back: Back }) {
  return (
    <Screen title="Cópia parada" back={back}>
      <p className="text-body">
        {share.role === 'owner'
          ? 'Este aparelho perdeu a ligação com o compartilhamento. A campanha continua aqui, inteira.'
          : 'Quem criou a campanha parou de compartilhar ou tirou você dela. O que está aqui é a última versão que chegou.'}
      </p>
      <p className="text-body">Para acompanhar de novo, peça um convite. Se continuar por aqui, ela segue só neste aparelho.</p>
      <Button variant="secondary" onClick={() => void endShare(share.campaignId)}>
        Continuar só neste aparelho
      </Button>
    </Screen>
  )
}
