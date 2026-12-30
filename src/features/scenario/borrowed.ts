import type { RevealRef } from '../../reveal/index.ts'
import { countLabel } from '../campaign/text.ts'

/** A campaign character going into a one-off fight. */
export interface BorrowedHero {
  characterId: string
  classId: string
  classLabel: string
  name: string
  level: number
  maxHp: number
  items: string[]
  campaignName: string
  /** The class and the items may still be locked outside that campaign: only this fight gets to know them. */
  reveals: RevealRef[]
}

export const borrowedLine = (hero: BorrowedHero) =>
  [hero.classLabel === hero.name ? '' : hero.classLabel, `nível ${hero.level}`, countLabel(hero.items.length, 'item', 'itens')].filter(Boolean).join(' · ')
