import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, expect, it, vi } from 'vitest'
import GoogleReviews from '@/pages/GoogleReviews'

const { getData } = vi.hoisted(() => ({ getData: vi.fn() }))
vi.mock('@/hooks/useApi', () => ({ useApi: getData }))
beforeEach(() => {
  getData.mockReturnValue({ loading: false, error: null, reload: vi.fn(), data: {
    total: 19, excluded_empty: 81, has_more: true,
    collection_stats: { count: 429, average: 4.87, ratings: { '4': 38 } },
    reviews: [{ id: '1', author: 'anurag kAMBLE', avatar_link: 'https://lh3.googleusercontent.com/avatar', author_url: '', body: 'Helpful leaders<br>and a lovely trek.',
      rating: 4, date: '2026-01-01', photos: [], source_url: 'https://www.google.com/maps' }],
  } })
})

it('shows review authors in title case and displays their profile avatar', () => {
  const { container } = render(<MemoryRouter initialEntries={['/reviews?rating=4']}><GoogleReviews /></MemoryRouter>)
  expect(screen.getByRole('heading', { name: 'Anurag Kamble' })).toBeTruthy()
  expect(container.querySelector('article img')?.getAttribute('src')).toBe('https://lh3.googleusercontent.com/avatar')
  expect(container.querySelector('article p.whitespace-pre-line')?.textContent).toBe('Helpful leaders\nand a lovely trek.')
  expect(container.querySelector('article')?.className).toContain('review-note')
  expect(container.querySelector('article')?.className).toContain('break-inside-avoid')
  expect(container.querySelector('article p.whitespace-pre-line')?.className).not.toContain('min-h')
})

it('uses a responsive masonry flow for mixed-length reviews and photos', () => {
  getData.mockReturnValueOnce({ loading: false, error: null, reload: vi.fn(), data: {
    total: 2, excluded_empty: 81, has_more: false,
    collection_stats: { count: 429, average: 4.87, ratings: { '4': 38 } },
    reviews: [
      { id: '1', author: 'A traveler', avatar_link: '', author_url: '', body: 'A short review.', rating: 5, date: '2026-01-01', photos: [], source_url: '' },
      { id: '2', author: 'Another traveler', avatar_link: '', author_url: '', body: 'A detailed review with photos.', rating: 5, date: '2026-01-01', photos: ['https://example.com/photo.jpg'], source_url: '' },
    ],
  } })
  const { container } = render(<MemoryRouter><GoogleReviews /></MemoryRouter>)
  const masonry = container.querySelector('article')?.parentElement
  expect(masonry?.className).toContain('columns-1')
  expect(masonry?.className).toContain('sm:columns-2')
  expect(masonry?.className).toContain('lg:columns-3')
  expect(masonry?.querySelectorAll('article.break-inside-avoid')).toHaveLength(2)
})

it('searches, sorts, filters and paginates through the backend', async () => {
  render(<MemoryRouter><GoogleReviews /></MemoryRouter>)
  fireEvent.change(screen.getByLabelText('Search reviews'), { target: { value: 'solo' } })
  fireEvent.click(screen.getByRole('button', { name: 'Search' }))
  await waitFor(() => expect(getData.mock.lastCall?.[0]).toContain('q=solo'))
  fireEvent.change(screen.getByLabelText('Sort by'), { target: { value: 'lowest' } })
  await waitFor(() => expect(getData.mock.lastCall?.[0]).toContain('sort=lowest'))
  fireEvent.click(screen.getByLabelText('With photos only'))
  await waitFor(() => expect(getData.mock.lastCall?.[0]).toContain('photos_only=true'))
  fireEvent.click(screen.getByRole('button', { name: 'Next' }))
  await waitFor(() => expect(getData.mock.lastCall?.[0]).toContain('offset=12'))
  fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
  await waitFor(() => expect(getData.mock.lastCall?.[0]).toBe('/reviews?limit=12'))
})
