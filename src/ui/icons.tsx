import type { ButtonHTMLAttributes, ReactNode } from 'react'

/** Stroke icons, 2 px, the same style as the bottom navigation. Always decorative: the button carries the name. */
function Icon({ children, fill = false, size = 24 }: { children: ReactNode; fill?: boolean; size?: number }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      aria-hidden="true"
      fill={fill ? 'currentColor' : 'none'}
      stroke={fill ? 'none' : 'currentColor'}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </svg>
  )
}

export const CloseIcon = () => (
  <Icon>
    <path d="M6 6l12 12M18 6 6 18" />
  </Icon>
)

export const MoreIcon = () => (
  <Icon fill>
    <circle cx="5" cy="12" r="2" />
    <circle cx="12" cy="12" r="2" />
    <circle cx="19" cy="12" r="2" />
  </Icon>
)

/** The rules, over the fight. */
export const BookIcon = () => (
  <Icon>
    <path d="M12 6c-2-1.5-5-2-8-2v15c3 0 6 .5 8 2 2-1.5 5-2 8-2V4c-3 0-6 .5-8 2zM12 6v15" />
  </Icon>
)

/** A line that opens something. */
export const ForwardIcon = () => (
  <Icon>
    <path d="M9 6l6 6-6 6" />
  </Icon>
)

/** Change a name or number. */
export const PencilIcon = () => (
  <Icon>
    <path d="M4 20l1-4L16 5l3 3L8 19z" />
    <path d="M14 7l3 3" />
  </Icon>
)

export const MinusIcon = () => (
  <Icon>
    <path d="M6 12h12" />
  </Icon>
)

export const PlusIcon = () => (
  <Icon>
    <path d="M6 12h12M12 6v12" />
  </Icon>
)

/** A campaign, as in the bottom navigation. */
export const FlagIcon = () => (
  <Icon>
    <path d="M6 21V4M6 4h11l-2 4 2 4H6" />
  </Icon>
)

/** A fight outside the campaigns. */
export const SwordsIcon = () => (
  <Icon>
    <path d="M5 4l14 14M19 4L5 18M4 15l5 5M20 15l-5 5" />
  </Icon>
)

/** The character sheet. */
export const PersonIcon = () => (
  <Icon>
    <circle cx="12" cy="8" r="4" />
    <path d="M4 21c0-5 4-7 8-7s8 2 8 7" />
  </Icon>
)

export const TrashIcon = () => (
  <Icon>
    <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
  </Icon>
)

export const BackIcon = () => (
  <Icon>
    <path d="M20 12H5M11 6l-6 6 6 6" />
  </Icon>
)

/** A room's door. */
export const DoorIcon = ({ open = false }: { open?: boolean }) => (
  <Icon size={28}>
    <path d={`M5 21V8a7 7 0 0 1 14 0v13M3 21h18${open ? 'M11 21V5l-6 3' : 'M15 13v2'}`} />
  </Icon>
)

/** A chest, next to its number. */
export const ChestIcon = ({ open = false }: { open?: boolean }) => (
  <Icon size={28}>
    <path d={open ? 'M4 12h16v7H4zM5 12 4 7a2 2 0 0 1 1.6-2.2L17 3l2 5' : 'M4 11V9a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v2M4 11h16v8H4zM12 10v4'} />
  </Icon>
)

/** Opens a list of options below. */
export const DownIcon = () => (
  <Icon>
    <path d="M6 9l6 6 6-6" />
  </Icon>
)

/** Something only its owner looks at. */
export const EyeIcon = () => (
  <Icon size={28}>
    <path d="M2 12c2.5-4.5 6-7 10-7s7.5 2.5 10 7c-2.5 4.5-6 7-10 7s-7.5-2.5-10-7z" />
    <circle cx="12" cy="12" r="3" />
  </Icon>
)

/** Gold, next to a price. */
export const CoinIcon = () => (
  <Icon>
    <circle cx="12" cy="12" r="9" />
    <path d="M12 8l3 4-3 4-3-4z" />
  </Icon>
)

/** "Apagar a última": a backspace key. */
export const EraseIcon = () => (
  <Icon>
    <path d="M9 5h11v14H9l-6-7z" />
    <path d="M12 9l5 6M17 9l-5 6" />
  </Icon>
)

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Required: an icon alone has no visible name. */
  'aria-label': string
  /** `ground`: 2 px outline in the text color. `onHero`: filled with the dark ground, inside the candle-colored block. `plain`: no outline. */
  tone?: 'ground' | 'onHero' | 'plain'
}

const TONES = {
  ground: 'border-2 border-outline text-ink',
  onHero: 'bg-ground text-ink',
  plain: 'text-ink',
} as const

/** A round 48 px button with only an icon. */
export function IconButton({ tone = 'plain', className = '', type = 'button', ...rest }: IconButtonProps) {
  return (
    <button
      type={type}
      className={`flex size-touch shrink-0 items-center justify-center rounded-full disabled:opacity-40 ${TONES[tone]} ${className}`}
      {...rest}
    />
  )
}
