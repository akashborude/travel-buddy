import { describe, expect, it } from 'vitest'
import { suggestCode } from '@/components/booking/CouponField'
import { offerFor, ruleLabel } from '@/components/trek/GroupOffers'
import type { GroupOffer } from '@/lib/types'

const OFFERS: GroupOffer[] = [
  { code: 'DUODUO', min_pax: 2, max_pax: 2, percent: 5, description: '' },
  { code: 'TRIOTRIO', min_pax: 3, max_pax: 4, percent: 7, description: '' },
  { code: 'BULKBULK', min_pax: 5, max_pax: null, percent: 10, description: '' },
]

describe('group offers', () => {
  it('matches the right code for the party size', () => {
    expect(offerFor(OFFERS, 1)).toBeUndefined()
    expect(offerFor(OFFERS, 2)?.code).toBe('DUODUO')
    expect(offerFor(OFFERS, 3)?.code).toBe('TRIOTRIO')
    expect(offerFor(OFFERS, 4)?.code).toBe('TRIOTRIO')
    expect(offerFor(OFFERS, 5)?.code).toBe('BULKBULK')
    expect(offerFor(OFFERS, 20)?.code).toBe('BULKBULK')
  })

  it('labels rules', () => {
    expect(OFFERS.map(ruleLabel)).toEqual(['2 people', '3–4 people', '5+ people'])
  })

  it('suggests a code for the largest party in the backpack', () => {
    expect(suggestCode([{ batch_id: 1, pax: 1 }])).toBeNull()
    expect(suggestCode([{ batch_id: 1, pax: 2 }])).toBe('DUODUO')
    expect(suggestCode([{ batch_id: 1, pax: 1 }, { batch_id: 2, pax: 4 }])).toBe('TRIOTRIO')
    expect(suggestCode([{ batch_id: 1, pax: 6 }])).toBe('BULKBULK')
  })
})
