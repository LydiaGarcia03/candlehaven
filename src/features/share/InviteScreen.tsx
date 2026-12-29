import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { shareByRemoteId } from '../../db/sync-store.ts'
import { joinCampaign, readInvite, type ShareResult } from '../../sync/client.ts'
import type { Invite } from '../../sync/types.ts'
import { Button } from '../../ui/Button.tsx'
import { Candle } from '../../ui/Candle.tsx'
import { Panel } from '../../ui/Panel.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { StickyFooter } from '../../ui/StickyFooter.tsx'
import { NameField } from './NameField.tsx'
import { PasteInvite } from './PasteInvite.tsx'
import { FAILURE, inviteLink } from './text.ts'

const BACK = { to: '/campanha', label: 'Ir para as campanhas' }

/** Opened by the invite's link. Before entering it shows only the campaign's name and the role. */
export function InviteScreen() {
  const { inviteId = '' } = useParams()
  return <InviteBody key={inviteId} inviteId={inviteId} />
}

function InviteBody({ inviteId }: { inviteId: string }) {
  const [found, setFound] = useState<ShareResult<Invite | undefined>>()
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let current = true
    void readInvite(inviteId).then((r) => {
      if (current) setFound(r)
    })
    return () => {
      current = false
    }
  }, [inviteId, attempt])

  if (!found) {
    return (
      <Screen title="Convite" back={BACK}>
        <p role="status" className="text-body">
          Abrindo o convite…
        </p>
      </Screen>
    )
  }
  if (!found.ok) {
    return (
      <Screen title="Convite" back={BACK}>
        <p role="alert" className="text-body">
          {FAILURE[found.reason]}
        </p>
        <Button
          onClick={() => {
            setFound(undefined)
            setAttempt((n) => n + 1)
          }}
        >
          Tentar de novo
        </Button>
      </Screen>
    )
  }
  return found.value ? <Enter invite={found.value} /> : <Invalid />
}

function Invalid() {
  const [pasting, setPasting] = useState(false)
  return (
    <Screen title="Este convite não vale mais" back={BACK}>
      <Candle state="inert" />
      <p className="text-body">Quem criou a campanha trocou o convite ou parou de compartilhar. Peça um novo.</p>
      <Button variant="secondary" onClick={() => setPasting(true)}>
        Colar outro convite
      </Button>
      {pasting && <PasteInvite onClose={() => setPasting(false)} />}
    </Screen>
  )
}

const installed = () => globalThis.matchMedia?.('(display-mode: standalone)').matches === true

function Enter({ invite }: { invite: Invite }) {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState('')
  const mine = useLiveQuery(async () => (await shareByRemoteId(invite.remoteId)) ?? null, [invite.remoteId])
  if (mine === undefined) return null
  // Already in. A viewer may still use a "play together" invite.
  if (mine && !busy && !mine.ended && (mine.role !== 'viewer' || invite.role === 'viewer')) {
    return (
      <Screen title={invite.campaignName} back={BACK}>
        <p className="text-body">Você já está nesta campanha.</p>
        <Button main onClick={() => void navigate(`/campanha/${mine.campaignId}`, { replace: true })}>
          Abrir a campanha
        </Button>
      </Screen>
    )
  }

  const enter = async () => {
    setBusy(true)
    setError('')
    const result = await joinCampaign(invite, name.trim())
    if (result.ok) {
      await navigate(`/campanha/${result.value}`, { replace: true })
      return
    }
    setBusy(false)
    setError(FAILURE[result.reason])
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(inviteLink(invite.id))
      setCopied('Copiado. No app instalado, toque em "Entrar com convite".')
    } catch {
      setCopied('Não deu para copiar. Copie o endereço desta página.')
    }
  }

  return (
    <>
      <Screen title={invite.role === 'player' ? 'Venha jogar junto' : 'Venha acompanhar'} back={BACK}>
        <div className="flex justify-center gap-6 py-2">
          <Candle state="strong" />
          <Candle state="strong" />
        </div>
        <p className="text-body">
          Este convite é para <strong>{invite.campaignName}</strong>. Você vai ver tudo o que a mesa já descobriu
          {invite.role === 'player' ? ' e o que mudar aparece para todos.' : ', sem mudar nada.'}
        </p>
        <NameField value={name} onChange={setName} />
        {!installed() && (
          <Panel className="flex flex-col gap-2">
            <p className="text-body">
              <strong>Já tem o app instalado?</strong> Copie o convite e cole dentro dele, para a campanha ficar no lugar certo.
            </p>
            <Button variant="secondary" onClick={() => void copy()}>
              Copiar convite
            </Button>
            {copied && (
              <p role="status" className="text-support font-bold">
                {copied}
              </p>
            )}
          </Panel>
        )}
      </Screen>
      <StickyFooter>
        {error && (
          <p role="alert" className="text-body font-bold">
            {error}
          </p>
        )}
        <Button main disabled={busy || !name.trim()} onClick={() => void enter()}>
          {busy ? 'Entrando…' : 'Entrar na campanha'}
        </Button>
      </StickyFooter>
    </>
  )
}
