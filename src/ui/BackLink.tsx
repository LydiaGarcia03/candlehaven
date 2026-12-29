import { Link } from 'react-router'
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
