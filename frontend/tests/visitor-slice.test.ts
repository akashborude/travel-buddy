import { beforeEach, describe, expect, it } from 'vitest'
import {
  initialVisitor,
  isLeadPopupAllowed,
  loadVisitor,
  normalizePhone,
  saveVisitor,
  shouldAskForLead,
  VISITOR_KEY,
  visitorCleared,
  visitorIdentified,
  visitorReducer,
  welcomeShown,
} from '@/store/visitorSlice'

describe('visitorSlice', () => {
  beforeEach(() => localStorage.clear())

  it('identifies a visitor and queues the welcome modal', () => {
    const s = visitorReducer(initialVisitor, visitorIdentified({ name: '  Rohan Patil ', phone: '9876543210', leadId: 7 }))
    expect(s).toMatchObject({ name: 'Rohan Patil', phone: '9876543210', leadId: 7, welcomePending: true })
    expect(visitorReducer(s, welcomeShown()).welcomePending).toBe(false)
  })

  it('clears visitor identity', () => {
    expect(visitorReducer({ ...initialVisitor, name: 'Rohan', phone: '9876543210' }, visitorCleared())).toEqual(initialVisitor)
  })

  it('persists without the transient welcome flag and validates on load', () => {
    saveVisitor({ name: 'Rohan', phone: '9876543210', leadId: 3, welcomePending: true })
    expect(JSON.parse(localStorage.getItem(VISITOR_KEY) ?? '{}')).not.toHaveProperty('welcomePending')
    expect(loadVisitor()).toMatchObject({ name: 'Rohan', phone: '9876543210', leadId: 3, welcomePending: false })
    localStorage.setItem(VISITOR_KEY, JSON.stringify({ name: 5, phone: '123', leadId: 'x' }))
    expect(loadVisitor()).toEqual(initialVisitor)
    localStorage.setItem(VISITOR_KEY, '{not json')
    expect(loadVisitor()).toEqual(initialVisitor)
  })

  it('never asks on admin, checkout or booking pages', () => {
    for (const p of ['/admin', '/admin/leads', '/checkout', '/booking/abc']) expect(isLeadPopupAllowed(p)).toBe(false)
    for (const p of ['/', '/treks', '/treks/kalsubai', '/gallery', '/administrator-tips']) expect(isLeadPopupAllowed(p)).toBe(true)
  })

  it('requires every unidentified visitor to enter their details', () => {
    expect(shouldAskForLead(initialVisitor, '/')).toBe(true)
    expect(shouldAskForLead({ ...initialVisitor, phone: '9876543210' }, '/')).toBe(false)
    expect(shouldAskForLead({ ...initialVisitor, phone: '', dismissedUntil: Date.now() + 86_400_000 }, '/')).toBe(true)
  })

  it('normalises Indian mobile numbers like the backend', () => {
    expect(normalizePhone('+91 98765 43210')).toBe('9876543210')
    expect(normalizePhone('09876543210')).toBe('9876543210')
    expect(normalizePhone('919876543210')).toBe('9876543210')
    expect(normalizePhone('12345')).toBeNull()
    expect(normalizePhone('5876543210')).toBeNull()
  })
})
