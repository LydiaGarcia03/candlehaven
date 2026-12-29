import { useState } from 'react'
import { NumberPad } from '../../ui/NumberPad.tsx'
import { rankLabel, type UnknownHealth } from './content.ts'

/**
 * Asks, one by one, the health of monsters whose formula the app does not understand.
 * The table reads it on the stat sheet; the app never guesses.
 */
export function AskHealth({
  unknown,
  onDone,
  onClose,
}: {
  unknown: readonly UnknownHealth[]
  onDone: (entered: Record<string, number>) => void
  onClose: () => void
}) {
  const [entered, setEntered] = useState<Record<string, number>>({})
  const next = unknown.find((u) => entered[`${u.monsterId}:${u.rank}`] === undefined)
  if (!next) return null
  return (
    <NumberPad
      key={`${next.monsterId}:${next.rank}`}
      title={`Vida de ${next.label} (${rankLabel(next.rank).toLowerCase()})`}
      note={`A ficha diz "${next.formula}". Veja o valor para este nível na ficha do monstro.`}
      maxDigits={3}
      confirmLabel={(n) => `${n} de vida`}
      onClose={onClose}
      onConfirm={(n) => {
        const all = { ...entered, [`${next.monsterId}:${next.rank}`]: n }
        setEntered(all)
        if (unknown.every((u) => all[`${u.monsterId}:${u.rank}`] !== undefined)) onDone(all)
      }}
    />
  )
}
