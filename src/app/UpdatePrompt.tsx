import { useRegisterSW } from 'virtual:pwa-register/react'
import { Button } from '../ui/Button.tsx'

/**
 * The service worker never updates on its own (registerType: 'prompt'): a new version waits until
 * someone accepts, so it never arrives in the middle of a fight.
 */
export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    offlineReady: [offlineReady, setOfflineReady],
    updateServiceWorker,
  } = useRegisterSW()

  if (!needRefresh && !offlineReady) return null

  return (
    <div className="fixed inset-x-0 top-0 z-50 pt-[env(safe-area-inset-top)]">
      <div
        role="status"
        className="mx-auto mt-2 flex w-[calc(100%-36px)] max-w-[444px] flex-col gap-3 rounded-base border-2 border-outline bg-surface p-4"
      >
        {needRefresh ? (
          <>
            <p className="text-body">Há uma nova versão do app. Atualize quando não estiver no meio de um turno.</p>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="secondary" onClick={() => setNeedRefresh(false)}>
                Depois
              </Button>
              <Button onClick={() => void updateServiceWorker(true)}>Atualizar agora</Button>
            </div>
          </>
        ) : (
          <>
            <p className="text-body">Pronto para usar sem internet.</p>
            <Button variant="secondary" onClick={() => setOfflineReady(false)}>
              Entendi
            </Button>
          </>
        )}
      </div>
    </div>
  )
}
