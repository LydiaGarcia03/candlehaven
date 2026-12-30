import type { ConditionId } from '../content/glossary.ts'

/** A whole block in the condition's color, with running text on it (4.5:1 or more). */
export const CONDITION_BLOCK: Record<ConditionId, string> = {
  poison: 'bg-cond-poison text-on-cond',
  wound: 'bg-cond-wound text-on-cond-light',
  immobilize: 'bg-cond-immobilize text-on-cond',
  disarm: 'bg-cond-disarm text-on-cond',
  stun: 'bg-cond-stun text-on-cond',
  muddle: 'bg-cond-muddle text-on-cond',
  curse: 'bg-cond-curse text-on-cond',
  bless: 'bg-cond-bless text-on-cond-light',
  invisible: 'bg-cond-invisible text-on-cond',
  strengthen: 'bg-cond-strengthen text-on-cond-light',
}
