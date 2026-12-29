import type { ButtonHTMLAttributes } from 'react'
import { buttonClasses, type ButtonLook } from './buttonClasses.ts'

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, ButtonLook {}

/** Primary (candle color or wax), secondary (2 px outline) or text (candle color, no background). */
export function Button({ variant, tone, main, className = '', type = 'button', ...rest }: ButtonProps) {
  return <button type={type} className={`${buttonClasses({ variant, tone, main })} ${className}`} {...rest} />
}
