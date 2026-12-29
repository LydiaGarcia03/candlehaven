import type { ReactNode } from 'react'
import { NavLink } from 'react-router'

interface NavItem {
  to: string
  label: string
  icon: ReactNode
}

const ICON_PROPS = {
  viewBox: '0 0 24 24',
  width: 24,
  height: 24,
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
} as const

const ITEMS: NavItem[] = [
  {
    to: '/campanha',
    label: 'Campanha',
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M6 21V4M6 4h11l-2 4 2 4H6" />
      </svg>
    ),
  },
  {
    to: '/personagens',
    label: 'Personagens',
    icon: (
      <svg {...ICON_PROPS}>
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21c0-4 4-6 8-6s8 2 8 6" />
      </svg>
    ),
  },
  {
    to: '/combate',
    label: 'Combate',
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M5 4l14 14M19 4L5 18M4 15l5 5M20 15l-5 5" />
      </svg>
    ),
  },
  {
    to: '/regras',
    label: 'Regras',
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M12 6c-2-1.5-5-2-8-2v15c3 0 6 .5 8 2 2-1.5 5-2 8-2V4c-3 0-6 .5-8 2zM12 6v15" />
      </svg>
    ),
  },
]

/** Campanha, Personagens, Combate, Regras. The current item has the candle color as background. */
export function BottomNav() {
  return (
    <nav aria-label="Principal" className="pb-safe">
      <ul className="grid grid-cols-4 gap-1 rounded-base bg-surface p-1">
        {ITEMS.map((item) => (
          <li key={item.to}>
            <NavLink
              to={item.to}
              className={({ isActive }) =>
                `flex min-h-[56px] flex-col items-center justify-center gap-0.5 rounded-base px-1 text-small font-bold ${
                  isActive ? 'bg-accent text-on-accent' : 'text-ink-soft'
                }`
              }
            >
              {item.icon}
              <span>{item.label}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
