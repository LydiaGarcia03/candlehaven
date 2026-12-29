import { describe, expect, it } from 'vitest'
import type { LiveStatus } from '../../sync/client.ts'
import { allWell, connectionNotice, statusLabel } from './text.ts'

const live: LiveStatus = { campaignId: 'c', status: 'live', liveAt: 0, stalled: false, quota: false }

describe('what the connection says', () => {
  it('nothing while all is well', () => {
    expect([statusLabel(live), allWell(live), connectionNotice(live, false)]).toEqual(['Ao vivo', true, undefined])
  })
  it('a stuck change puts the candle out and says it is kept', () => {
    const stuck = { ...live, stalled: true }
    expect([statusLabel(stuck), allWell(stuck)]).toEqual(['Envio parado', false])
    expect(connectionNotice(stuck, false)).toMatch(/ainda não chegaram aos outros/)
  })
  it('the end of the quota wins over the other reasons', () => {
    const over: LiveStatus = { ...live, status: 'offline', stalled: true, quota: true }
    expect([statusLabel(over), allWell(over)]).toEqual(['Limite do dia', false])
    expect(connectionNotice(over, false)).toMatch(/limite gratuito de hoje acabou.*continuar jogando/)
    expect(connectionNotice(over, true)).toMatch(/volta a aparecer amanhã/)
  })
})
