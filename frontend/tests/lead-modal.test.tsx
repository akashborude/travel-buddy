import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const post = vi.fn()
vi.mock('@/lib/api', () => ({
  api: { post: (...a: unknown[]) => post(...a) },
  errorMessage: (e: unknown) => (e instanceof Error ? e.message : 'error'),
}))
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() } }))

import { LeadModal } from '@/components/visitor/LeadModal'

function setup() {
  const onDone = vi.fn()
  render(
    <MemoryRouter>
      <LeadModal open onDone={onDone} />
    </MemoryRouter>,
  )
  return { onDone }
}

describe('LeadModal', () => {
  beforeEach(() => {
    post.mockReset()
    sessionStorage.clear()
  })

  it('validates name and phone before calling the API', async () => {
    setup()
    fireEvent.click(screen.getByRole('button', { name: "Let's go" }))
    expect(await screen.findByText('Please enter your name')).toBeTruthy()
    expect(screen.getByText('Enter a valid 10-digit mobile number')).toBeTruthy()
    expect(post).not.toHaveBeenCalled()
  })

  it('submits a normalised lead with attribution', async () => {
    post.mockResolvedValue({ id: 9, name: 'Rohan Patil' })
    const { onDone } = setup()
    fireEvent.change(screen.getByLabelText(/Your name/), { target: { value: ' Rohan   Patil ' } })
    fireEvent.change(screen.getByLabelText(/Mobile number/), { target: { value: '+91 98765 43210' } })
    fireEvent.click(screen.getByRole('button', { name: "Let's go" }))
    await waitFor(() => expect(onDone).toHaveBeenCalledWith({ name: 'Rohan Patil', phone: '9876543210', leadId: 9 }))
    expect(post).toHaveBeenCalledWith('/leads', expect.objectContaining({ name: 'Rohan Patil', phone: '9876543210', source: 'welcome_popup' }))
  })

  it('never blocks the visitor when the API fails', async () => {
    post.mockRejectedValue(new Error('Server waking up'))
    const { onDone } = setup()
    fireEvent.change(screen.getByLabelText(/Your name/), { target: { value: 'Sneha' } })
    fireEvent.change(screen.getByLabelText(/Mobile number/), { target: { value: '9123456780' } })
    fireEvent.click(screen.getByRole('button', { name: "Let's go" }))
    await waitFor(() => expect(onDone).toHaveBeenCalledWith({ name: 'Sneha', phone: '9123456780', leadId: null }))
  })

  it('cannot be dismissed without entering details', () => {
    setup()
    fireEvent.keyDown(document, { key: 'Escape' })
    fireEvent.click(document.querySelector('[aria-hidden]') as Element)
    expect(screen.getByRole('dialog')).toBeTruthy()
  })

  it('is an accessible dialog with a privacy link', () => {
    setup()
    expect(screen.getByRole('dialog', { name: 'Before you explore…' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Privacy' }).getAttribute('href')).toBe('/privacy')
  })
})
