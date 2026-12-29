import type { ReactNode } from 'react'

/** The screen's main action, fixed at the bottom, above the navigation when it shows. The line on top marks where the list ends, so a block cut by it reads as "scroll for more". */
export function StickyFooter({ children }: { children: ReactNode }) {
  return (
    <div className="sticky bottom-(--nav-height) z-10 border-t border-line bg-ground">
      <div className="mx-auto flex w-full max-w-[480px] flex-col gap-2 px-screen pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">{children}</div>
    </div>
  )
}
