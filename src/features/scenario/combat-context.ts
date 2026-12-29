import { createContext, useContext } from 'react'
import type { RunRow } from '../../db/database.ts'
import type { Gate } from '../../reveal/index.ts'
import type { CombatState } from '../../rules/combat.ts'
import type { MonsterContext } from './content.ts'

export interface CombatContextValue {
  run: RunRow
  state: CombatState
  gate: Gate
  /** Saves one action at once, keeping the state before it for Desfazer. */
  act: (label: string, change: (state: CombatState) => CombatState) => void
  monsterContext: MonsterContext
  /** This device only follows the fight: nothing here may change it. */
  following: boolean
}

export const CombatContext = createContext<CombatContextValue | undefined>(undefined)

export function useCombat(): CombatContextValue {
  const value = useContext(CombatContext)
  if (!value) throw new Error('useCombat fora de um combate')
  return value
}
