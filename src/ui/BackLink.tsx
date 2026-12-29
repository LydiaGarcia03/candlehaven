import { Link } from 'react-router'
import { Button } from './Button.tsx'
import { buttonClasses } from './buttonClasses.ts'
import { BackIcon } from './icons.tsx'

/** The way back to the previous screen, at the top left: an arrow and where it goes. */
export function BackLink({ to, label }: { to: string; label: string }) {
  return (
    <Link to={to} className={`${buttonClasses({ variant: 'text' })} self-start`}>
      <BackIcon />
      {label}
    </Link>
  )
}

/** The same, when going back is an action and not an address. */
export function BackButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button variant="text" className="self-start" onClick={onClick}>
      <BackIcon />
      {label}
    </Button>
  )
}
