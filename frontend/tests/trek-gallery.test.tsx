import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { TrekGallery } from '@/components/trek/TrekGallery'

describe('TrekGallery', () => {
  it('counts unique images and makes every backend photo available in the grid and viewer', () => {
    const photos = ['/1.jpg', '/2.jpg', '/3.jpg', '/4.jpg', '/5.jpg', '/6.jpg']
    render(<TrekGallery photos={[...photos, '/1.jpg', '']} title="Aadrai" seed={1} />)
    expect(screen.getByText('+3 more photos')).toBeTruthy()
    const trigger = screen.getAllByRole('button', { name: 'View all 6 photos of Aadrai' })[0]
    trigger.focus()
    fireEvent.click(trigger)
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getAllByRole('img')).toHaveLength(6)
    fireEvent.click(within(dialog).getByRole('button', { name: 'Enlarge photo 6 of 6' }))
    expect(within(dialog).getByRole('img').getAttribute('src')).toBe('/6.jpg')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Next photo' }))
    expect(screen.getByText('Photo 1 of 6')).toBeTruthy()
    fireEvent.keyDown(screen.getByRole('button', { name: 'All photos' }), { key: 'ArrowLeft' })
    expect(screen.getByText('Photo 6 of 6')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'All photos' }))
    expect(within(dialog).getAllByRole('img')).toHaveLength(6)
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(document.activeElement).toBe(trigger)
    expect(document.body.style.overflow).not.toBe('hidden')
  })

  it('handles missing photos and a single image without a misleading extra-photo count', () => {
    const { rerender } = render(<TrekGallery photos={[]} title="Aadrai" seed={1} />)
    expect(screen.queryByRole('button')).toBeNull()
    rerender(<TrekGallery photos={['/cover.jpg']} title="Aadrai" seed={1} />)
    fireEvent.click(screen.getByRole('button', { name: 'View all 1 photos of Aadrai' }))
    fireEvent.click(screen.getByRole('button', { name: 'Enlarge photo 1 of 1' }))
    expect((screen.getByRole('button', { name: 'Next photo' }) as HTMLButtonElement).disabled).toBe(true)
  })
})
