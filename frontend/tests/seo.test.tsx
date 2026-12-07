import { render, waitFor } from '@testing-library/react'
import { expect, it } from 'vitest'
import { Seo } from '@/components/seo/Seo'

it('sets canonical, search/social metadata and structured data for an indexable page', async () => {
  render(<Seo
    title="Sahyadri treks | TravelBuddy"
    description="Find a trek around Pune."
    path="/treks"
    jsonLd={{ '@context': 'https://schema.org', '@type': 'WebSite', name: 'TravelBuddy' }}
  />)

  await waitFor(() => {
    expect(document.title).toBe('Sahyadri treks | TravelBuddy')
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(`${window.location.origin}/treks`)
  })

  expect(document.querySelector('meta[name="description"]')?.getAttribute('content')).toBe('Find a trek around Pune.')
  expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toContain('index, follow')
  expect(document.querySelector('meta[property="og:url"]')?.getAttribute('content')).toBe(`${window.location.origin}/treks`)
  expect(JSON.parse(document.getElementById('seo-jsonld')?.textContent ?? '{}')).toMatchObject({ '@type': 'WebSite' })
})

it('prevents private pages from being indexed', async () => {
  render(<Seo title="My Booking | TravelBuddy" description="Private booking details." noIndex />)

  await waitFor(() => {
    expect(document.querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex, nofollow')
    expect(document.querySelector('meta[name="googlebot"]')?.getAttribute('content')).toBe('noindex, nofollow')
  })
})
