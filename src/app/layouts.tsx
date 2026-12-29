import { useLiveQuery } from 'dexie-react-hooks'
import { Link, Outlet, useLocation } from 'react-router'
import { useEffect, useRef } from 'react'
import { currentRun } from '../db/runs.ts'
import { useApplySettings } from '../features/settings/useSettings.ts'
import { FollowingContext, useFollowedCampaigns, useFollowing } from '../features/share/following.ts'
import { SyncAgent } from '../features/share/SyncAgent.tsx'
import { BottomNav } from '../ui/BottomNav.tsx'
import { buttonClasses } from '../ui/buttonClasses.ts'
import { Panel } from '../ui/Panel.tsx'
import { Screen } from '../ui/Screen.tsx'

export function RootLayout() {
  useApplySettings()
  const followed = useFollowedCampaigns()
  if (!followed) return null
  return (
    <FollowingContext value={followed}>
      <div className="flex min-h-dvh flex-col">
        <SyncAgent />
        <Outlet />
      </div>
    </FollowingContext>
  )
}

/**
 * Screens with the bottom navigation. It stays at the bottom, within reach of the thumb.
 * During a fight, and while its ending is being applied, it gives way to the fixed button; the way back is the round title.
 */
export function TabsLayout() {
  const { pathname } = useLocation()
  const run = useLiveQuery(() => currentRun(), [])
  // Whoever only follows has no fixed button: the navigation stays.
  const following = useFollowing(run?.campaignId)
  const fighting = run !== undefined && (run.status === 'active' || run.campaignId !== undefined)
  const hideNav = pathname === '/combate' && fighting && !following
  const nav = useRef<HTMLDivElement>(null)
  // Fixed footers sit right above the navigation, whose height follows the text size and the phone's safe area.
  useEffect(() => {
    const element = nav.current
    if (!element || typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(() => document.documentElement.style.setProperty('--nav-height', `${element.offsetHeight}px`))
    observer.observe(element)
    return () => {
      observer.disconnect()
      document.documentElement.style.removeProperty('--nav-height')
    }
  }, [])
  return (
    <>
      <main className="flex flex-1 flex-col">
        <Outlet />
      </main>
      <div ref={nav} className={`sticky bottom-0 bg-ground ${hideNav ? 'hidden' : ''}`}>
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
