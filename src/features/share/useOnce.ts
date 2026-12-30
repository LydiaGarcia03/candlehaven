import { useState } from 'react'
import { getShare } from '../../db/sync-store.ts'
import { claim } from '../../sync/client.ts'
import type { ClaimStep } from '../../sync/types.ts'
import { FAILURE } from './text.ts'

/**
 * For what must happen only once at the table: applying rewards and chests, and taking them back. In a shared campaign
 * it is reserved on the server first, so it needs internet; otherwise it just happens. A one-off fight, without a campaign,
 * is only on this device.
 */
export function useOnce(campaignId: string | undefined) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const run = async <T,>(entity: string, step: ClaimStep, work: () => Promise<T>): Promise<T | undefined> => {
    setBusy(true)
    setError('')
    try {
      const share = campaignId === undefined ? undefined : await getShare(campaignId)
      if (share && !share.ended) {
        const result = await claim(share, entity, step)
        if (!result.ok) {
          setError(result.reason === 'offline' ? 'Numa campanha compartilhada isto precisa de internet, para não valer duas vezes. Tente de novo quando a conexão voltar.' : FAILURE[result.reason])
          return undefined
        }
        if (result.value === 'taken') {
          setError('Outra pessoa da mesa acabou de fazer isto. Espere a tela se atualizar.')
          return undefined
        }
      }
      return await work()
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, run }
}
