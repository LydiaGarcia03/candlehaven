import { describe, expect, it } from 'vitest'
import { INERT_BOARD, nextElementStateOnTap, waneAll, waneElement } from './elements.ts'

describe('element candles', () => {
  it('cycles inert → strong → waning → inert on tap', () => {
    expect(nextElementStateOnTap('inert')).toBe('strong')
    expect(nextElementStateOnTap('strong')).toBe('waning')
    expect(nextElementStateOnTap('waning')).toBe('inert')
  })

  it('wanes strong → waning → inert at the end of the round', () => {
    expect(waneElement('strong')).toBe('waning')
    expect(waneElement('waning')).toBe('inert')
    expect(waneElement('inert')).toBe('inert')
  })

  it('wanes every element together', () => {
    expect(waneAll({ ...INERT_BOARD, fire: 'strong', dark: 'waning' })).toEqual({ ...INERT_BOARD, fire: 'waning' })
  })
})
