import { useState } from 'react'
import { Button } from './Button.tsx'
import { Sheet } from './Sheet.tsx'

export interface NumberPadProps {
  title: string
  /** The confirm button's text for a value, e.g. (3) => "Aplicar 3 de dano". */
  confirmLabel: (value: number) => string
  onConfirm: (value: number) => void
  onClose: () => void
  /** Starting value; empty when absent. The first digit typed replaces it. */
  initial?: number
  /** Most digits accepted (initiative 2, damage 2). */
  maxDigits?: number
  /** Smallest value accepted; below it the confirm button is off. */
  min?: number
  /** Extra line under the number, e.g. the poison reminder on a heal. */
  note?: string
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const

/** Big-button keypad for numbers, without the phone keyboard: damage, heal, initiative. */
export function NumberPad({ title, confirmLabel, onConfirm, onClose, initial, maxDigits = 2, min = 1, note }: NumberPadProps) {
  const [digits, setDigits] = useState(initial === undefined ? '' : String(initial))
  const [typed, setTyped] = useState(false)
  const value = digits === '' ? undefined : Number(digits)
  const valid = value !== undefined && value >= min
  const press = (key: string) => {
    setDigits((d) => (!typed || d === '0' ? key : d.length >= maxDigits ? d : d + key))
    setTyped(true)
  }

  return (
    <Sheet
      title={title}
      onClose={onClose}
      footer={
        <Button main disabled={!valid} onClick={() => valid && onConfirm(value)}>
          {valid ? confirmLabel(value) : 'Digite um número'}
        </Button>
      }
    >
      <p className="text-center font-display text-hp-turn font-bold tabular-nums" aria-live="polite">
        {digits === '' ? '–' : digits}
      </p>
      {note && <p className="text-center text-support text-ink-soft">{note}</p>}
      <div className="grid grid-cols-3 gap-2">
        {KEYS.map((key) => (
          <PadKey key={key} label={key} onPress={() => press(key)} />
        ))}
        <PadKey label="Apagar" small onPress={() => {
            setTyped(true)
            setDigits((d) => d.slice(0, -1))
          }} />
        <PadKey label="0" onPress={() => press('0')} />
        <PadKey label="Limpar" small onPress={() => setDigits('')} />
      </div>
    </Sheet>
  )
}

function PadKey({ label, onPress, small = false }: { label: string; onPress: () => void; small?: boolean }) {
  return (
    <button
      type="button"
      onClick={onPress}
      className={`min-h-hp-button rounded-base bg-ground text-ink ${small ? 'text-strong font-bold' : 'font-display text-hp font-bold'}`}
    >
      {label}
    </button>
  )
}
