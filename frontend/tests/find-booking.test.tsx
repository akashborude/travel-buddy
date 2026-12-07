import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { expect, it, vi } from 'vitest'
import FindBooking from '@/pages/FindBooking'

const { post } = vi.hoisted(() => ({ post: vi.fn() }))
vi.mock('@/lib/api', () => ({ api: { post }, errorMessage: (error: Error) => error.message }))

it('searches with only a phone and shows matching references', async () => {
  post.mockResolvedValue({ public_token: null, matches: [{ code_hint: 'TB-***123', created_at: '2026-10-28T00:00:00Z' }], has_more: false })
  render(<MemoryRouter><FindBooking /></MemoryRouter>)
  fireEvent.change(screen.getByLabelText(/Mobile number/), { target: { value: '9876543210' } })
  expect((screen.getByLabelText('Name (optional)') as HTMLInputElement).required).toBe(false)
  expect((screen.getByLabelText('Booking code (optional)') as HTMLInputElement).required).toBe(false)
  fireEvent.click(screen.getByRole('button', { name: /Find booking/ }))
  await waitFor(() => expect(post).toHaveBeenCalledWith('/orders/lookup', { phone: '9876543210', name: '', code: '' }))
  expect(await screen.findByText('TB-***123')).toBeTruthy()
})
