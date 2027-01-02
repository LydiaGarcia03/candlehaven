import { Button } from '../../ui/Button.tsx'
import { CheckMark } from '../../ui/CheckMark.tsx'
import { FlagIcon, ForwardIcon, SwordsIcon } from '../../ui/icons.tsx'
import { Panel } from '../../ui/Panel.tsx'
import { Sheet } from '../../ui/Sheet.tsx'
import { ScenarioBadge } from '../campaign/ScenarioBadge.tsx'

export interface ScenarioOption {
  id: string
  name: string
  note: string
}

export interface PlaceAndScenarioProps {
  /** Undefined in a one-off fight. */
  campaignName: string | undefined
  chosen: ScenarioOption | undefined
  /** How many more there are to choose from. */
  others: number
  notice: string | undefined
  onChange: () => void
}

/** While setting a fight up: where it is going to be, only to read, and the scenario, which its whole line changes. */
export function PlaceAndScenario({ campaignName, chosen, others, notice, onChange }: PlaceAndScenarioProps) {
  return (
    <Panel className="flex flex-col gap-2">
      <div className="flex items-center gap-3">
        <span className="flex w-11 shrink-0 justify-center">{campaignName === undefined ? <SwordsIcon /> : <FlagIcon />}</span>
        <p className="min-w-0 flex-1">
          <span className="block text-strong font-bold break-words">{campaignName ?? 'Combate avulso'}</span>
          <span className="block text-support text-ink-soft">{campaignName === undefined ? 'Modo casual: vale só para esta partida' : 'Vale para a campanha'}</span>
        </p>
      </div>
      <button type="button" aria-haspopup="dialog" onClick={onChange} className="-mb-2 flex min-h-main items-center gap-3 border-t border-line py-2 text-left text-ink">
        {chosen && <ScenarioBadge id={chosen.id} look="open" />}
        <span className="min-w-0 flex-1">
          <span className="block text-body font-bold break-words">{chosen?.name ?? 'Nenhum cenário escolhido'}</span>
          <span className="block text-support text-ink-soft">{others > 0 ? `Mais ${others} para jogar` : (chosen?.note ?? 'Liberem um pelo número')}</span>
        </span>
        <span className="flex shrink-0 items-center text-strong font-bold text-accent">
          {chosen ? 'Trocar' : 'Escolher'}
          <ForwardIcon />
        </span>
      </button>
      {notice && (
        <p className="pt-2 text-support text-ink-soft" role="status">
          {notice}
        </p>
      )}
    </Panel>
  )
}

export interface ScenarioPickerProps {
  options: readonly ScenarioOption[]
  chosen: string | undefined
  onPick: (id: string) => void
  onNumber: () => void
  onClose: () => void
}

/** The scenarios to play. A tap chooses and closes. */
export function ScenarioPicker({ options, chosen, onPick, onNumber, onClose }: ScenarioPickerProps) {
  return (
    <Sheet title="Escolher cenário" onClose={onClose}>
      {options.length === 0 ? (
        <p className="text-body">Nenhum cenário para jogar agora.</p>
      ) : (
        <ul className="border-t border-line">
          {options.map((s) => {
            const on = s.id === chosen
            return (
              <li key={s.id} className="border-b border-line">
                <button type="button" aria-pressed={on} onClick={() => onPick(s.id)} className="flex min-h-main w-full items-center gap-3 py-2 text-left text-ink">
                  <ScenarioBadge id={s.id} look={on ? 'open' : 'other'} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-body font-bold break-words">{s.name}</span>
                    <span className="block text-support text-ink-soft">{s.note}</span>
                  </span>
                  {on && <CheckMark on />}
                </button>
              </li>
            )
          })}
        </ul>
      )}
      <Button variant="secondary" onClick={onNumber}>
        Liberar cenário pelo número
      </Button>
    </Sheet>
  )
}
