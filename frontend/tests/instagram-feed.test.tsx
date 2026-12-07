import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import InstagramFeed from '@/components/InstagramFeed'

afterEach(() => vi.unstubAllGlobals())

describe('InstagramFeed', () => {
  it('loads another cached page without losing the existing cards', async () => {
    const item = (id: string) => ({ shortcode: id, media_type: 'POST', timestamp: '2026-01-01T00:00:00Z', caption: '',
      embed_url: `https://www.instagram.com/p/${id}/embed/`, permalink: `https://www.instagram.com/p/${id}/` })
    const fetch = vi.fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ posts: [item('FIRST')], has_more: true, next_offset: 9, total: 2 }) })
      .mockRejectedValueOnce(new Error('temporary outage'))
      .mockResolvedValueOnce({ ok: true, json: async () => ({ posts: [item('SECOND')], has_more: false, total: 2 }) })
    vi.stubGlobal('fetch', fetch)
    render(<InstagramFeed />)
    fireEvent.click(await screen.findByRole('button', { name: 'Load more' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Retry loading more' }))
    await waitFor(() => expect(document.querySelectorAll('iframe')).toHaveLength(2))
    expect(fetch.mock.calls[2][0]).toContain('offset=9')
    expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull()
  })

  it('loads embeds, filters reels and posts, and keeps direct links', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({
      username: 'travelbuddy.pune', profile_url: 'https://www.instagram.com/travelbuddy.pune/',
      posts: ['REEL', 'POST'].map((media_type, index) => ({
        shortcode: `ABC${index}`, media_type, timestamp: '2026-01-01T00:00:00Z', caption: 'Trail story',
        embed_url: `https://www.instagram.com/p/ABC${index}/embed/`, permalink: `https://www.instagram.com/p/ABC${index}/`,
      })),
    }) }))
    render(<InstagramFeed />)
    expect(screen.getByRole('status')).toBeTruthy()
    await waitFor(() => expect(document.querySelectorAll('iframe')).toHaveLength(2))
    fireEvent.click(screen.getByRole('button', { name: 'Reels Only' }))
    await waitFor(() => expect(document.querySelectorAll('iframe')).toHaveLength(1))
    expect(screen.getByTitle(/Instagram reel/).getAttribute('loading')).toBe('lazy')
    fireEvent.click(screen.getByRole('button', { name: 'Posts Only' }))
    expect(await screen.findByTitle(/Instagram post/)).toBeTruthy()
    expect(screen.getByRole('link', { name: /Open on Instagram/ })).toBeTruthy()
  })

  it('shows a useful profile link when the backend fails', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
    render(<InstagramFeed />)
    expect(await screen.findByRole('link', { name: 'Visit @travelbuddy.pune' })).toBeTruthy()
    expect(document.querySelector('iframe')).toBeNull()
  })

  it('handles a cold empty cache without displaying broken embeds', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ posts: [] }) }))
    render(<InstagramFeed />)
    expect(await screen.findByText('The stories continue on Instagram.')).toBeTruthy()
  })
})
