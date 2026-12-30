/** Visiting the city between scenarios (docs/regras.md, "Cidade" and "Eventos"). */

/** Gold of one donation: once per visit and per character. */
export const DONATION = 10
/** Blessing cards a donation puts in the donor's modifier deck for the next scenario. */
export const DONATION_BLESSINGS = 2
/** Total of donations that opens an envelope. The screens say so only once it is reached. */
export const DONATIONS_GOAL = 100

/**
 * Whether a road event comes before the next scenario. Not before the first one, nor when it is the same as the last or
 * linked to it. Scenarios linked to the city and casual mode are not in the data: the table skips it by hand.
 */
export function roadEvent({ played, last, next, linked }: { played: boolean; last: string | undefined; next: string; linked: boolean }): 'none' | 'same' | 'linked' | 'needed' {
  if (!played) return 'none'
  if (last === next) return 'same'
  return last !== undefined && linked ? 'linked' : 'needed'
}
