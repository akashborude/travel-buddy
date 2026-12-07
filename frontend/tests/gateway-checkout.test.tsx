import { act, render } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { GatewayCheckout, GATEWAY_POLL_MS } from '@/components/booking/GatewayCheckout'
import { api } from '@/lib/api'
import type { Booking } from '@/lib/types'

vi.mock('@/lib/api', () => ({ api: { get: vi.fn() } }))
vi.mock('@/components/booking/Countdown', () => ({ Countdown: () => null }))
afterEach(() => { vi.useRealTimers(); vi.clearAllMocks() })

it('does not overlap slow requests and stops after unmount', async () => {
  vi.useFakeTimers()
  let resolve!: (value: unknown) => void
  vi.mocked(api.get).mockImplementation(() => new Promise(r => { resolve = r }))
  const booking = { status: 'PENDING_PAYMENT', public_token: 'test', amount: 100,
    checkout: { provider: 'youpi', checkout_url: 'https://gateway.test/checkout/1' } } as Booking
  const onStatusChange = vi.fn()
  const view = render(<GatewayCheckout booking={booking} onStatusChange={onStatusChange} />)
  await act(async () => { await vi.advanceTimersByTimeAsync(GATEWAY_POLL_MS * 5) })
  expect(api.get).toHaveBeenCalledTimes(1)
  await act(async () => { resolve({ status: 'CONFIRMED', checkout: booking.checkout }) })
  expect(onStatusChange).toHaveBeenCalledTimes(1)
  view.unmount()
  await act(async () => { await vi.advanceTimersByTimeAsync(GATEWAY_POLL_MS * 5) })
  expect(api.get).toHaveBeenCalledTimes(1)
})
