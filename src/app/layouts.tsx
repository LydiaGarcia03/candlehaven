import { Link, Outlet } from 'react-router'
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

/** Screens with the bottom navigation. It stays at the bottom, within reach of the thumb. */
export function TabsLayout() {
  return (
    <>
      <main className="flex flex-1 flex-col">
        <Outlet />
      </main>
      <div className="sticky bottom-0 bg-ground">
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
