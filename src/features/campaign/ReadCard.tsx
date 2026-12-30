import { useNavigate } from 'react-router'
import type { Gate } from '../../reveal/index.ts'
import type { Back } from '../../ui/back.ts'
import { NumberPad } from '../../ui/NumberPad.tsx'
import { eventIdOf, eventTitle } from './event-text.ts'

/** Types the number of the card bought at the table and opens it. `onClose` gets what went wrong, if anything did. */
export function ReadCard({ campaignId, type, gate, back, onClose }: { campaignId: string; type: 'city' | 'road'; gate: Gate; back?: Back; onClose: (notice?: string) => void }) {
  const navigate = useNavigate()
  const { title } = eventTitle(eventIdOf(type, 0))
  const open = (n: number) => {
    const id = eventIdOf(type, n)
    if (gate.event(id).locked) onClose(`Não há ${title.toLowerCase()} ${n}. Confira o número.`)
    else void navigate(`/campanha/${campaignId}/eventos/${id}`, { state: back && { back } })
  }
  return <NumberPad title={title} confirmLabel={(n) => `Ler a carta ${n}`} onClose={() => onClose()} onConfirm={open} />
}
