import { useLiveQuery } from 'dexie-react-hooks'
import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router'
import { campaignCharacters, createCharacter, currentCampaign } from '../../db/campaigns.ts'
import { prosperityLevel, startingGold, xpForLevel } from '../../rules/campaign.ts'
import { retirementsBefore } from '../../rules/character.ts'
import { Button } from '../../ui/Button.tsx'
import { CloseIcon, IconButton } from '../../ui/icons.tsx'
import { NumberPad } from '../../ui/NumberPad.tsx'
import { Panel } from '../../ui/Panel.tsx'
import { useCampaignGate } from '../campaign/content.ts'
import { useFollowing } from '../share/following.ts'
import { Stepper } from '../scenario/Stepper.tsx'

type Step = 1 | 2 | 3

const STEP_TITLES: Record<Step, string> = { 1: 'Escolha a classe', 2: 'Nome e nível', 3: 'Missão pessoal' }

/** New character in three steps: class; name, player and level; the personal quest by card number. */
export function NewCharacter() {
  const navigate = useNavigate()
  const campaign = useLiveQuery(async () => (await currentCampaign()) ?? null)
  const gate = useCampaignGate(campaign?.id)
  const following = useFollowing(campaign?.id)
  const known = useLiveQuery(async () => (campaign ? { active: await campaignCharacters(campaign.id), retired: await campaignCharacters(campaign.id, 'retired') } : undefined), [campaign?.id])
  const [step, setStep] = useState<Step>(1)
  const [classId, setClassId] = useState<string>()
  const [name, setName] = useState('')
  const [player, setPlayer] = useState('')
  const [someoneElse, setSomeoneElse] = useState(false)
  /** Only when changed by hand: retirements from before the app. */
  const [retiredBefore, setRetiredBefore] = useState<number>()
  const [level, setLevel] = useState(1)
  const [quest, setQuest] = useState<string | null>()
  const [askingQuest, setAskingQuest] = useState(false)
  const [questError, setQuestError] = useState<string>()
  const [busy, setBusy] = useState(false)

  if (campaign === null || following) return <Navigate to="/personagens" replace />
  if (!campaign || !gate || !known) return null

  const atTable = known.active.map((c) => c.classId)
  const players = [...new Set([...known.active, ...known.retired].map((c) => c.player).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'))
  const retirements = retiredBefore ?? retirementsBefore(player.trim(), known.retired)
  const choosePlayer = (name: string, other: boolean) => {
    setPlayer(name)
    setSomeoneElse(other)
    setRetiredBefore(undefined)
  }
  const prosperity = prosperityLevel(campaign.prosperityMarks)
  const classes = gate.listClasses().flatMap((c) => (c.locked ? [] : [c.content]))
  const chosen = classes.find((c) => c.name === classId)
  const close = () => void navigate('/personagens')

  const create = async () => {
    if (!chosen) return
    setBusy(true)
    const id = await createCharacter(campaign.id, {
      player,
      name: name.trim() || chosen.label,
      classId: chosen.name,
      level,
      ...(quest ? { personalQuest: quest } : {}),
      ...(player.trim() ? { retiredBefore: retirements } : {}),
    })
    void navigate(`/personagens/${id}`, { replace: true })
  }

  let footer
  if (step === 1) {
    footer = (
      <Button main disabled={!chosen} onClick={() => setStep(2)}>
        {chosen ? `Continuar com ${chosen.label}` : 'Escolha uma classe'}
      </Button>
    )
  } else if (step === 2) {
    footer = (
      <Button main onClick={() => setStep(3)}>
        Continuar
      </Button>
    )
  } else {
    footer = (
      <Button main disabled={quest === undefined || busy} onClick={() => void create()}>
        {quest === undefined ? 'Digite a carta ou siga sem missão' : `Criar ${name.trim() || chosen?.label}`}
      </Button>
    )
  }

  return (
    <div className="mx-auto flex w-full max-w-[480px] flex-1 flex-col gap-3 px-screen pt-3 pb-4">
      <header className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-support text-ink-soft">Passo {step} de 3</p>
          <h1 className="font-display text-title font-medium">{STEP_TITLES[step]}</h1>
        </div>
        <IconButton aria-label="Cancelar" onClick={close}>
          <CloseIcon />
        </IconButton>
      </header>
      <div className="grid grid-cols-3 gap-1.5" aria-hidden="true">
        {[1, 2, 3].map((n) => (
          <span key={n} className={`h-1.5 rounded-full ${n <= step ? 'bg-accent' : 'bg-line'}`} />
        ))}
      </div>

      {step === 1 && (
        <div role="radiogroup" aria-label="Classe" className="flex flex-col gap-2">
          {classes.map((c) => {
            const selected = c.name === classId
            return (
              <button
                key={c.name}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => {
                  setClassId(c.name)
                  setName('')
                }}
                className={`flex min-h-hp-button items-center gap-3 rounded-base border-2 px-4 text-left ${
                  selected ? 'border-ink bg-ink text-on-accent' : 'border-surface bg-surface text-ink'
                }`}
              >
                <span className="min-w-0 flex-1 font-display text-name font-bold">{c.label}</span>
                {atTable.includes(c.name) && <span className="text-support font-bold">Já na mesa</span>}
              </button>
            )
          })}
        </div>
      )}

      {step === 2 && chosen && (
        <Panel className="flex flex-col gap-3">
          <div className={players.length === 0 ? 'grid grid-cols-2 gap-2' : 'flex flex-col gap-3'}>
            <label className="flex min-w-0 flex-col gap-1">
              <span className="text-support">Nome</span>
              <input
                value={name}
                placeholder={chosen.label}
                onChange={(event) => setName(event.target.value)}
                className="min-h-touch w-full min-w-0 rounded-base border-2 border-outline bg-sunken px-3 text-body text-ink placeholder:text-ink-soft"
              />
            </label>
            {players.length > 0 && (
              <div role="radiogroup" aria-label="Quem vai jogar" className="flex flex-col gap-1">
                <span className="text-support">Quem vai jogar?</span>
                <div className="flex flex-wrap gap-2">
                  {[...players, undefined].map((p) => {
                    const on = p === undefined ? someoneElse : !someoneElse && player === p
                    return (
                      <button
                        key={p ?? ''}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => choosePlayer(p ?? '', p === undefined)}
                        className={`min-h-touch max-w-full rounded-base border-2 px-4 text-body font-bold break-words ${on ? 'border-ink bg-ink text-on-accent' : 'border-outline text-ink'}`}
                      >
                        {p ?? 'Outra pessoa'}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
            {(players.length === 0 || someoneElse) && (
              <label className="flex min-w-0 flex-col gap-1">
                <span className="text-support">Jogador</span>
                <input
                  value={player}
                  onChange={(event) => choosePlayer(event.target.value, someoneElse)}
                  className="min-h-touch w-full min-w-0 rounded-base border-2 border-outline bg-sunken px-3 text-body text-ink"
                />
              </label>
            )}
          </div>
          {player.trim() && (
            <Stepper
              label="Já aposentou"
              value={retirements}
              min={0}
              max={20}
              onChange={setRetiredBefore}
              note={`Quantos personagens ${player.trim()} já aposentou: cada um dá 1 vantagem adicional. Quem joga com dois ao mesmo tempo usa um nome para cada.`}
            />
          )}
          <Stepper
            label="Nível"
            value={level}
            min={1}
            max={prosperity}
            onChange={setLevel}
            note={prosperity === 1 ? 'Com prosperidade 1, todos começam no nível 1.' : `Até ${prosperity}, a prosperidade.`}
          />
          <p className="text-support text-ink-soft">
            Começa com {xpForLevel(level)} XP e {startingGold(level)} de ouro.
            {level > 1 ? ` As cartas e as vantagens adicionais dos níveis acima de 1 ficam para escolher na ficha.` : ''}
          </p>
        </Panel>
      )}

      {step === 3 && (
        <div className="flex flex-col gap-3 rounded-base border-2 border-dashed border-outline p-4">
          <p className="text-body">Comprem 2 cartas de missão pessoal. Fique com 1, devolva a outra e digite o número da que ficou.</p>
          <Button variant="secondary" onClick={() => setAskingQuest(true)}>
            {quest ? `Carta ${quest}` : 'Digitar o número da carta'}
          </Button>
          {questError && (
            <p className="text-support" role="status">
              {questError}
            </p>
          )}
          <Button variant="text" className="self-start" onClick={() => setQuest(null)} aria-pressed={quest === null}>
            {quest === null ? 'Sem missão pessoal (escolhido)' : 'Seguir sem missão (baralho vazio)'}
          </Button>
          <p className="text-support text-ink-soft">O texto da missão só aparece na ficha, segurando para ver.</p>
        </div>
      )}

      <div className="mt-auto flex flex-col gap-2 pt-2">
        {footer}
        {step > 1 && (
          <Button variant="text" onClick={() => setStep((s) => (s - 1) as Step)}>
            Voltar
          </Button>
        )}
      </div>

      {askingQuest && (
        <NumberPad
          title="Carta de missão pessoal"
          maxDigits={3}
          confirmLabel={(n) => `Carta ${n}`}
          onClose={() => setAskingQuest(false)}
          onConfirm={(n) => {
            setAskingQuest(false)
            const id = String(n)
            if (gate.personalQuest(id).locked) {
              setQuestError(`Não há carta de missão pessoal ${id}. Confira o número no canto da carta.`)
            } else {
              setQuestError(undefined)
              setQuest(id)
            }
          }}
        />
      )}
    </div>
  )
}
