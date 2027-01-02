const CHECK_PATH = 'M8 15.6l5 5L22.4 10'

/** Marked or not: a circle with the app's own check, never the character of the device's font. Decorative: the control says its state. */
export function CheckMark({ on, large = false }: { on: boolean; large?: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 30 30" className={`shrink-0 ${large ? 'size-11' : 'size-8'}`}>
      <circle cx="15" cy="15" r="13.5" strokeWidth="2" className={on ? 'fill-accent stroke-accent' : 'fill-none stroke-outline'} />
      {on && <path d={CHECK_PATH} fill="none" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" className="stroke-on-accent" />}
    </svg>
  )
}

/** Only the check, in the color of a small line of text. */
export function SmallCheck() {
  return (
    <svg aria-hidden="true" viewBox="6 7 18.5 16" width="17" height="15" className="shrink-0">
      <path d={CHECK_PATH} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
