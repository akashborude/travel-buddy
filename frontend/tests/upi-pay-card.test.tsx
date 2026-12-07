import { render } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { UpiPayCard } from '@/components/booking/UpiPayCard'
import type { Booking } from '@/lib/types'

vi.mock('@/components/booking/Countdown', () => ({ Countdown: () => null }))

it('renders a scannable UPI QR code on the payment card', () => {
  const booking = {
    status: 'PENDING_PAYMENT',
    hold_expires_at: '2026-10-29T18:00:00+05:30',
    upi_uri: 'upi://pay?pa=travelbuddy%40upi&pn=TravelBuddy&am=1000&cu=INR',
    amount: 1000,
    upi_id: 'travelbuddy@upi',
    payee_name: 'TravelBuddy',
    code: 'TB-123456',
    public_token: 'private-token',
  } as Booking

  const { container } = render(<UpiPayCard booking={booking} onSubmitted={vi.fn()} />)

  expect(container.querySelector('svg title')?.textContent).toBe('UPI QR for ₹1,000')
})
