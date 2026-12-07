import { act, fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { GoogleReviews } from '@/components/reviews/GoogleReviews'
import collection from '@/data/googleReviews.json'

let width: number
let listeners: Set<() => void>
beforeEach(() => {
  width = 390
  listeners = new Set()
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() { return width >= (query.includes('1024') ? 1024 : 640) },
    addEventListener: (_event: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_event: string, listener: () => void) => listeners.delete(listener),
  }))
})

describe('Google review collection', () => {
  it('lets mobile visitors reach every selected review and prevents going past either end', () => {
    const { container } = render(<GoogleReviews />)
    expect((screen.getByRole('button', { name: 'Previous reviews' }) as HTMLButtonElement).disabled).toBe(true)
    expect(container.querySelector('img')?.getAttribute('src')).toBe(collection.reviews[0].authorPhoto)
    if (collection.reviews[0].photos.length > 0) {
      expect(screen.getByRole('link', { name: `Open photo 1 from ${collection.reviews[0].author}'s review` }).getAttribute('href')).toBe(collection.reviews[0].photos[0])
    }
    for (const [index, review] of collection.reviews.entries()) {
      expect(screen.getByRole('heading', { name: review.author })).toBeTruthy()
      expect(screen.getByRole('link', { name: new RegExp(`review by ${review.author}`) }).getAttribute('href')).toBe(review.sourceUrl)
      if (index < collection.reviews.length - 1) fireEvent.click(screen.getByRole('button', { name: 'Next reviews' }))
    }
    expect((screen.getByRole('button', { name: 'Next reviews' }) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(screen.getByRole('button', { name: 'Previous reviews' }))
    expect(screen.getByRole('heading', { name: collection.reviews[13].author })).toBeTruthy()
  })

  it('expands the original review and resets pagination safely when the viewport changes', () => {
    const { unmount } = render(<GoogleReviews />)
    const expand = screen.getByRole('button', { name: /Read full review/ })
    fireEvent.click(expand)
    expect(expand.getAttribute('aria-expanded')).toBe('true')
    expect(document.getElementById(expand.getAttribute('aria-controls')!)?.textContent).toBe(collection.reviews[0].body)
    fireEvent.click(screen.getByRole('button', { name: 'Next reviews' }))
    act(() => { width = 1280; listeners.forEach(listener => listener()) })
    expect(screen.getAllByRole('article')).toHaveLength(3)
    expect(screen.getByText('Reviews 1–3 of 15')).toBeTruthy()
    unmount()
    expect(listeners.size).toBe(0)
  })
})
