import { useLiveQuery } from 'dexie-react-hooks'
import { Link, Outlet, useLocation } from 'react-router'
import { activeRun } from '../db/runs.ts'
import { useApplySettings } from '../features/settings/useSettings.ts'
import { BottomNav } from '../ui/BottomNav.tsx'
import { buttonClasses } from '../ui/buttonClasses.ts'
import { Panel } from '../ui/Panel.tsx'
import { Screen } from '../ui/Screen.tsx'

export function RootLayout() {
  useApplySettings()
  return (
    <div className="flex min-h-dvh flex-col">
      <Outlet />
    </div>
  )
}

/**
 * Screens with the bottom navigation. It stays at the bottom, within reach of the thumb.
 * During a fight it gives way to "Encerrar turno"; the way back is the round title.
 */
export function TabsLayout() {
  const { pathname } = useLocation()
  const fighting = useLiveQuery(async () => (await activeRun()) !== undefined, [], false)
  const hideNav = pathname === '/combate' && fighting
  return (
    <>
      <main className="flex flex-1 flex-col">
        <Outlet />
      </main>
      <div className={`sticky bottom-0 bg-ground ${hideNav ? 'hidden' : ''}`}>
        <div className="mx-auto w-full max-w-[480px] px-screen pt-2 pb-3">
          <BottomNav />
        </div>
      </div>
    </>
  )
}

/** Screens reached from another one (settings, about), without the bottom navigation. */
export function PageLayout() {
  return (
    <main className="flex flex-1 flex-col">
      <Outlet />
    </main>
  )
}

export function NotFound() {
  return (
    <Screen title="Página não encontrada">
      <Panel className="flex flex-col gap-3">
        <p className="text-body">Este endereço não existe no app. Volte para a campanha.</p>
        <Link to="/campanha" className={buttonClasses()}>
          Ir para a campanha
        </Link>
      </Panel>
    </Screen>
  )
}
