import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const post = vi.fn()
vi.mock('@/lib/api', () => ({
  api: { post: (...a: unknown[]) => post(...a) },
  errorMessage: (e: unknown) => (e instanceof Error ? e.message : 'error'),
}))
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }))

import { CouponField } from '@/components/booking/CouponField'

const QUOTE_OK = { code: 'TRIOTRIO', valid: true, message: 'TRIOTRIO applied — you save ₹210.', items: [], subtotal: 3000, discount_amount: 210, total: 2790 }
const QUOTE_BAD = { code: 'DUODUO', valid: false, message: 'DUODUO is for exactly 2 people on Kalsubai Peak Trek (you have 3).', items: [], subtotal: 3000, discount_amount: 0, total: 3000 }

describe('CouponField', () => {
  beforeEach(() => post.mockReset())

  it('applies a valid code (uppercased) and reports the quote', async () => {
    post.mockResolvedValue(QUOTE_OK)
    const onChange = vi.fn()
    render(<CouponField lines={[{ batch_id: 1, pax: 3 }]} onChange={onChange} />)
    fireEvent.change(screen.getByLabelText('Coupon code'), { target: { value: 'trio trio' } })
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }))
    await waitFor(() => expect(onChange).toHaveBeenCalledWith(QUOTE_OK))
    expect(post).toHaveBeenCalledWith('/coupons/quote', { code: 'TRIOTRIO', items: [{ batch_id: 1, pax: 3 }] })
    expect(screen.getByText('applied')).toBeTruthy()
  })

  it('shows the server explanation for an invalid code', async () => {
    post.mockResolvedValue(QUOTE_BAD)
    const onChange = vi.fn()
    render(<CouponField lines={[{ batch_id: 1, pax: 3 }]} onChange={onChange} />)
    fireEvent.change(screen.getByLabelText('Coupon code'), { target: { value: 'DUODUO' } })
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }))
    expect((await screen.findByRole('alert')).textContent).toContain('exactly 2 people')
    expect(onChange).toHaveBeenCalledWith(null)
  })

  it('suggests a code but never auto-applies it', () => {
    render(<CouponField lines={[{ batch_id: 1, pax: 2 }]} onChange={vi.fn()} />)
    expect(screen.getByRole('button', { name: /Try DUODUO/ })).toBeTruthy()
    expect(post).not.toHaveBeenCalled()
  })

  it('removes an applied code', async () => {
    post.mockResolvedValue(QUOTE_OK)
    const onChange = vi.fn()
    render(<CouponField lines={[{ batch_id: 1, pax: 3 }]} onChange={onChange} />)
    fireEvent.change(screen.getByLabelText('Coupon code'), { target: { value: 'TRIOTRIO' } })
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }))
    await screen.findByText('applied')
    fireEvent.click(screen.getByRole('button', { name: /Remove/ }))
    expect(onChange).toHaveBeenLastCalledWith(null)
  })
})
