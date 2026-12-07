import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { HurryBadge } from '@/components/trek/HurryBadge'

describe('HurryBadge', () => {
  it('shows the full message and seat count when few seats remain', () => {
    render(<HurryBadge seatsLeft={4} />)
    expect(screen.getByRole('status').textContent).toMatch('Hurry up!! Limited seats remaining · only 4 left')
  })

  it('hides the seat count when plenty remain and supports compact mode', () => {
    render(<HurryBadge seatsLeft={30} compact />)
    expect(screen.getByRole('status').textContent).toMatch(/^This weekend$/)
  })
})
