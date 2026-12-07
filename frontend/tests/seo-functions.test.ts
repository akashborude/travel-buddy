import { afterEach, expect, it, vi } from 'vitest'
import { onRequestGet as sitemap } from '../functions/sitemap.xml'
import { onRequestGet as robots } from '../functions/robots.txt'

afterEach(() => {
  vi.unstubAllGlobals()
})

it('serves a sitemap for the requested production host with live trek URLs', async () => {
  const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify([{ slug: 'aadrai-trail' }]), { status: 200 }))
  vi.stubGlobal('fetch', fetchMock)
  const response = await sitemap({
    request: new Request('https://travelbuddy.example/sitemap.xml'),
    env: { BACKEND_URL: 'https://api.travelbuddy.example' },
  })

  expect(response.status).toBe(200)
  expect(response.headers.get('content-type')).toContain('application/xml')
  const xml = await response.text()
  expect(xml).toContain('<loc>https://travelbuddy.example/</loc>')
  expect(xml).toContain('<loc>https://travelbuddy.example/treks/aadrai-trail</loc>')
  expect(xml).not.toContain('api.travelbuddy.example')
  expect(fetchMock).toHaveBeenCalledWith('https://api.travelbuddy.example/api/treks', expect.any(Object))
})

it('returns a visible configuration error when the API origin is missing', async () => {
  const response = await sitemap({
    request: new Request('https://travelbuddy.example/sitemap.xml'),
    env: {},
  })

  expect(response.status).toBe(503)
  expect(await response.text()).toContain('BACKEND_URL')
})

it('advertises the host-specific sitemap and excludes private routes from crawling', async () => {
  const response = robots({ request: new Request('https://travelbuddy.example/robots.txt') })
  const text = await response.text()

  expect(text).toContain('Disallow: /admin')
  expect(text).toContain('Disallow: /checkout')
  expect(text).toContain('Disallow: /booking/')
  expect(text).toContain('Sitemap: https://travelbuddy.example/sitemap.xml')
})
