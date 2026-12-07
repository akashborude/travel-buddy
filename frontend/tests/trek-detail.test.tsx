import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import TrekDetail from '@/pages/TrekDetail'
import type { BatchPublic, TrekDetail as Trek } from '@/lib/types'

const mocks = vi.hoisted(() => ({
  apiState: { data: undefined as Trek | undefined, error: null as string | null, loading: false, reload: vi.fn() },
  cartAdd: vi.fn(),
  cartSetOpen: vi.fn(),
  post: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}))

vi.mock('@/hooks/useApi', () => ({ useApi: () => mocks.apiState }))
vi.mock('@/store/cart', () => ({
  useCart: () => ({ add: mocks.cartAdd, setOpen: mocks.cartSetOpen }),
}))
vi.mock('@/store/config', () => ({
  useConfig: () => ({ business_phone: '919588622011', max_pax_per_booking: 5 }),
  whatsappLink: (phone: string) => `https://wa.me/${phone}`,
}))
vi.mock('@/lib/api', () => ({
  api: { post: mocks.post },
  errorMessage: (error: unknown) => error instanceof Error ? error.message : 'Something went wrong',
}))
vi.mock('sonner', () => ({ toast: { success: mocks.toastSuccess, error: mocks.toastError } }))
vi.mock('@/components/trek/GroupOffers', () => ({ GroupOffers: () => null }))
vi.mock('@/components/trek/ElevationProfile', () => ({ ElevationProfile: () => null }))

const firstBatch: BatchPublic = {
  id: 1, trek_id: 7, start_date: '2030-06-10', end_date: '2030-06-10', price: 1299,
  total_seats: 4, seats_left: 0, pickup_points: ['Pune - Wakad'], notes: '', status: 'open',
  is_this_weekend: false, is_past: false, photo_count: 0, cover_url: '',
}
const secondBatch: BatchPublic = { ...firstBatch, id: 2, price: 1499, seats_left: 2 }
const pastBatch: BatchPublic = { ...firstBatch, id: 3, start_date: '2029-06-10', end_date: '2029-06-10', is_past: true }
const trek: Trek = {
  id: 7, slug: 'aadrai-jungle-trek', title: 'Aadrai Jungle Trek', tagline: 'Into the green',
  category: 'forest', difficulty: 'moderate', duration_label: '1 Day', region: 'Maharashtra',
  base_price: 1299, max_altitude_m: 1000, lat: 19.29, lng: 73.72, cover_url: '',
  is_featured: false, is_archived: false, next_batch: null, upcoming_batches: 2,
  start_point: 'Pune', description: 'A beautiful forest trail.', highlights: ['Waterfall views'],
  inclusions: ['Guide'], exclusions: ['Lunch'], things_to_carry: ['Water bottle'],
  itinerary: [{ label: 'Waterfall', time: '9:00 AM', altitude_m: 1000, note: 'Take a break' }],
  upcoming: [firstBatch, secondBatch], past: [pastBatch], experiences: [],
  gallery: [
    { id: 1, batch_id: null, trek_id: 7, url: '/photo.jpg', public_id: '', kind: 'image', caption: '', width: 800, height: 600, created_at: null, trek_title: 'Aadrai Jungle Trek', trek_slug: 'aadrai-jungle-trek', batch_label: '', is_cover: false },
    { id: 2, batch_id: null, trek_id: 7, url: '/video.mp4', public_id: '', kind: 'video', caption: '', width: null, height: null, created_at: null, trek_title: 'Aadrai Jungle Trek', trek_slug: 'aadrai-jungle-trek', batch_label: '', is_cover: false },
  ],
  rating_avg: 4.5, rating_count: 2,
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/treks/aadrai-jungle-trek']}>
      <Routes>
        <Route path="/treks/:slug" element={<TrekDetail />} />
        <Route path="/checkout" element={<Location />} />
      </Routes>
    </MemoryRouter>,
  )
}

function Location() {
  const location = useLocation()
  return <p>Current path: {location.pathname}</p>
}

beforeEach(() => {
  mocks.apiState = { data: trek, error: null, loading: false, reload: vi.fn() }
  mocks.post.mockResolvedValue({})
})

afterEach(() => {
  vi.clearAllMocks()
})

describe('TrekDetail', () => {
  it('shows a loading state while the trek request is pending', () => {
    mocks.apiState = { data: undefined, error: null, loading: true, reload: vi.fn() }
    renderPage()
    expect(screen.getByRole('status', { name: 'Loading' })).toBeTruthy()
  })

  it('shows a retry action for request errors and the not-found page for missing treks', () => {
    const reload = vi.fn()
    mocks.apiState = { data: undefined, error: 'Service unavailable', loading: false, reload }
    const { rerender } = renderPage()
    expect(screen.getByRole('alert').textContent).toContain('Service unavailable')
    fireEvent.click(screen.getByRole('button', { name: /Try again/ }))
    expect(reload).toHaveBeenCalledOnce()

    mocks.apiState = { data: undefined, error: 'Trek not found', loading: false, reload }
    rerender(
      <MemoryRouter initialEntries={['/treks/aadrai-jungle-trek']}>
        <Routes><Route path="/treks/:slug" element={<TrekDetail />} /></Routes>
      </MemoryRouter>,
    )
    expect(screen.getByRole('heading', { name: 'Lost the trail?' })).toBeTruthy()
  })

  it('renders trek information and picks the first batch with available seats', () => {
    renderPage()
    expect(screen.getByRole('heading', { name: trek.title })).toBeTruthy()
    expect(screen.getByText('A beautiful forest trail.')).toBeTruthy()
    expect(screen.getByText(/Waterfall views/)).toBeTruthy()
    expect(screen.getByText('Guide')).toBeTruthy()
    expect(screen.getByText('Not included')).toBeTruthy()
    expect(screen.getByText('4.5 (2)')).toBeTruthy()
    const batchOptions = screen.getAllByRole('radio')
    expect(batchOptions).toHaveLength(2)
    expect(batchOptions[0].getAttribute('aria-checked')).toBe('false')
    expect(batchOptions[0].hasAttribute('disabled')).toBe(true)
    expect(batchOptions[1].getAttribute('aria-checked')).toBe('true')
    expect(screen.getByRole('img', { name: /photo 1/ }).getAttribute('src')).toContain('photo.jpg')
    expect(screen.queryByAltText('')).toBeNull()
  })

  it('clamps party size to seats, adds to the cart, and navigates to checkout', () => {
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'Add a person' }))
    expect(screen.getByText('₹2,998')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Add a person' }).hasAttribute('disabled')).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Pack it (add to backpack)' }))
    expect(mocks.cartAdd).toHaveBeenCalledWith({
      batchId: secondBatch.id, trekSlug: trek.slug, trekTitle: trek.title, startDate: secondBatch.start_date,
      endDate: secondBatch.end_date, price: secondBatch.price, pax: 2, maxPax: 2,
      coverUrl: trek.cover_url, pickupPoints: secondBatch.pickup_points,
    })
    expect(mocks.cartSetOpen).toHaveBeenCalledWith(true)
    expect(mocks.toastSuccess).toHaveBeenCalledOnce()

    fireEvent.click(screen.getByRole('button', { name: 'Book Now' }))
    expect(screen.getByText('Current path: /checkout')).toBeTruthy()
  })

  it('shows the no-dates call to action and does not offer a booking', () => {
    mocks.apiState = { ...mocks.apiState, data: { ...trek, upcoming: [] } }
    renderPage()
    expect(screen.getByText('New dates coming soon!')).toBeTruthy()
    expect(screen.getByRole('link', { name: /Ask on WhatsApp/ }).getAttribute('href')).toBe('https://wa.me/919588622011')
    expect(screen.queryByRole('button', { name: 'Book Now' })).toBeNull()
  })

  it('disables booking when every upcoming batch is full', () => {
    mocks.apiState = { ...mocks.apiState, data: { ...trek, upcoming: [firstBatch] } }
    renderPage()
    expect(screen.getByText('All upcoming batches are full.')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Book Now' })).toBeNull()
  })

  it('submits an experience for moderation and reports API failures', async () => {
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: /Write your experience/ }))
    fireEvent.change(screen.getByLabelText(/Which batch/), { target: { value: String(pastBatch.id) } })
    fireEvent.click(screen.getByRole('button', { name: '3 star' }))
    fireEvent.change(screen.getByLabelText(/Your name/), { target: { value: 'Riya Patil' } })
    fireEvent.change(screen.getByLabelText(/Your story/), { target: { value: 'The waterfall trail was unforgettable.' } })
    fireEvent.click(screen.getByRole('button', { name: 'Submit story' }))
    await waitFor(() => expect(mocks.post).toHaveBeenCalledWith('/experiences', {
      trek_id: trek.id, batch_id: pastBatch.id, name: 'Riya Patil', rating: 3,
      body: 'The waterfall trail was unforgettable.',
    }))
    expect(mocks.toastSuccess).toHaveBeenCalledWith('Thank you! Your story will appear after a quick review.')

    mocks.post.mockRejectedValueOnce(new Error('Service unavailable'))
    fireEvent.click(screen.getByRole('button', { name: /Write your experience/ }))
    fireEvent.change(screen.getByLabelText(/Your name/), { target: { value: 'Riya Patil' } })
    fireEvent.change(screen.getByLabelText(/Your story/), { target: { value: 'Another lovely trail experience.' } })
    fireEvent.click(screen.getByRole('button', { name: 'Submit story' }))
    await waitFor(() => expect(mocks.toastError).toHaveBeenCalledWith('Service unavailable'))
  })
})
