import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { saveSettings } from '../../db/settings.ts'
import type { Settings } from '../../db/settings-schema.ts'
import { Button } from '../../ui/Button.tsx'
import { buttonClasses } from '../../ui/buttonClasses.ts'
import { HeroPanel, Panel } from '../../ui/Panel.tsx'
import { Screen } from '../../ui/Screen.tsx'
import { Segmented } from '../../ui/Segmented.tsx'
import { Swatch } from '../../ui/Swatch.tsx'
import { Toggle } from '../../ui/Toggle.tsx'
import { CANDLE_COLOR_CHOICES, FONT_CHOICES, TEXT_SIZE_CHOICES } from './options.ts'
import { canVibrate, useSettings } from './useSettings.ts'

export function SettingsScreen() {
  const settings = useSettings()
  const [error, setError] = useState(false)

  const change = (patch: Partial<Settings>) => {
    setError(false)
    saveSettings(patch).catch(() => setError(true))
  }

  return (
    <Screen title="Configurações" back={{ to: '/campanha', label: 'Voltar à campanha' }}>
      {/* Live preview: every change applies at once. */}
      <HeroPanel aria-label="Prévia">
        <p className="font-display text-hero-name font-bold">Bruto, 7 de 10</p>
        <p className="mt-1 text-body">Envenenado. Quem atacar ganha +1.</p>
      </HeroPanel>

      {error && (
        <p role="alert" className="rounded-base bg-surface p-3 text-body">
          Não foi possível salvar a preferência. Tente de novo.
        </p>
      )}

      <Section title="Fonte">
        <Segmented
          label="Fonte"
          columns={2}
          value={settings.font}
          onChange={(font) => change({ font })}
          options={FONT_CHOICES.map((choice) => ({
            value: choice.value,
            label: choice.label,
            style: { fontFamily: choice.family },
            className: 'text-strong min-h-[56px]',
          }))}
        />
      </Section>

      <Section title="Tamanho do texto">
        <Segmented
          label="Tamanho do texto"
          value={settings.textSize}
          onChange={(textSize) => change({ textSize })}
          options={TEXT_SIZE_CHOICES.map((choice) => ({
            value: choice.value,
            label: choice.label,
            className: `${choice.className} min-h-[52px]`,
          }))}
        />
      </Section>

      <Section title="Cor da vela">
        <Swatch
          label="Cor da vela"
          value={settings.candleColor}
          onChange={(candleColor) => change({ candleColor })}
          options={CANDLE_COLOR_CHOICES}
        />
      </Section>

      <Panel className="flex flex-col divide-y divide-line py-1">
        <Toggle
          label="Tela sempre ligada no combate"
          checked={settings.keepScreenOn}
          onChange={(keepScreenOn) => change({ keepScreenOn })}
        />
        {canVibrate() && (
          <Toggle label="Vibrar ao mudar a vida" checked={settings.vibrate} onChange={(vibrate) => change({ vibrate })} />
        )}
      </Panel>

      <Link to="/sobre" className={`${buttonClasses({ variant: 'text' })} self-start`}>
        Sobre o app
      </Link>
      <Link to="/vitrine" className={`${buttonClasses({ variant: 'text' })} self-start`}>
        Vitrine de componentes
      </Link>

      <div className="mt-auto flex flex-col gap-2 pt-6 pb-safe">
        <p className="text-support text-ink-soft">O backup chega junto com as campanhas.</p>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" disabled>
            Exportar backup
          </Button>
          <Button variant="secondary" disabled>
            Importar backup
          </Button>
        </div>
      </div>
    </Screen>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h2 className="text-support font-bold text-ink-soft">{title}</h2>
      {children}
    </section>
  )
}
