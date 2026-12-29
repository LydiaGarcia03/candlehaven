import { useLiveStatus } from '../../sync/client.ts'
import { Panel } from '../../ui/Panel.tsx'
import { connectionNotice } from './text.ts'

/** Why what is on the screen may not be the same for everyone. Nothing while all is well. */
export function ConnectionNotice({ following = false }: { following?: boolean }) {
  const text = connectionNotice(useLiveStatus(), following)
  if (!text) return null
  return (
    <Panel role="status">
      <p className="text-body">{text}</p>
    </Panel>
  )
}
