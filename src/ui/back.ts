import { useLocation } from 'react-router'

export interface Back {
  to: string
  label: string
}

/** Where a screen goes back to: the one that opened it, when it said so in the link's state, or its usual place. */
export function useBack(usual: Back): Back & { asked: boolean } {
  const state = useLocation().state as { back?: Back } | null
  return state?.back ? { ...state.back, asked: true } : { ...usual, asked: false }
}
