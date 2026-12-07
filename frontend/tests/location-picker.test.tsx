import React, { StrictMode, useState } from 'react'
import L from 'leaflet'
import { MemoryRouter } from 'react-router'
import { TrailMap } from '../src/components/trek/TrailMap'
import type { TrekSummary } from '../src/lib/types'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { LocationPicker } from '../src/pages/admin/LocationPicker'

let map: L.Map
const createMap = L.map
beforeEach(() => {
  vi.spyOn(L, 'map').mockImplementation((...args) => { map = createMap(...args); return map })
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} })
})
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals() })

function Editor({ lat = null, lng = null }: { lat?: number | null; lng?: number | null }) {
  const [location, setLocation] = useState({ lat, lng })
  return <form onSubmit={event => { event.preventDefault(); throw new Error('Search submitted trek form') }}>
    <LocationPicker {...location} onChange={setLocation} />
  </form>
}

test('StrictMode map starts on Pune; click, drag, manual inputs and clear stay synchronized', () => {
  render(<StrictMode><Editor /></StrictMode>)
  expect(map.getZoom()).toBe(8)
  expect(map.getCenter().lat).toBeCloseTo(18.5204)
  act(() => { map.fire('click', { latlng: L.latLng(19.358136, 73.789736) }) })
  expect((screen.getByLabelText('Latitude') as HTMLInputElement).value).toBe('19.35814')
  let pin!: L.Marker
  map.eachLayer(layer => { if (layer instanceof L.Marker) pin = layer })
  act(() => { pin.setLatLng([19.33333, 73.78333]); pin.fire('dragend') })
  expect((screen.getByLabelText('Longitude') as HTMLInputElement).value).toBe('73.78333')
  fireEvent.change(screen.getByLabelText('Latitude'), { target: { value: '19.4' } })
  expect(pin.getLatLng().lat).toBe(19.4)
  fireEvent.click(screen.getByText('Clear location'))
  expect((screen.getByLabelText('Latitude') as HTMLInputElement).value).toBe('')
  expect(map.hasLayer(pin)).toBe(false)
})

test('saved location opens at zoom 13', () => {
  render(<Editor lat={19.35813} lng={73.78973} />)
  expect(map.getZoom()).toBe(13)
  expect(map.getCenter().lat).toBeCloseTo(19.35813)
})

test('search is explicit, ignores repeated clicks, and selection sets coordinates at zoom 14', async () => {
  let resolve!: (response: unknown) => void
  const fetch = vi.fn(() => new Promise(done => { resolve = done }))
  vi.stubGlobal('fetch', fetch)
  render(<Editor />)
  const input = screen.getByLabelText('Search places in India')
  fireEvent.change(input, { target: { value: 'Khireshwar' } })
  expect(fetch).not.toHaveBeenCalled()
  fireEvent.keyDown(input, { key: 'Enter' })
  fireEvent.keyDown(input, { key: 'Enter' })
  expect(fetch).toHaveBeenCalledTimes(1)
  expect(fetch.mock.calls[0][0]).toContain('countrycodes=in')
  await act(async () => resolve({ ok: true, json: async () => [{ place_id: 1, display_name: 'Khireshwar, Maharashtra', lat: '19.35', lon: '73.78' }] }))
  fireEvent.click(await screen.findByText('Khireshwar, Maharashtra'))
  expect(map.getZoom()).toBe(14)
  expect((screen.getByLabelText('Latitude') as HTMLInputElement).value).toBe('19.35')
})

test('search shows empty results and network errors', async () => {
  vi.spyOn(Date, 'now').mockReturnValue(2000000000000)
  const fetch = vi.fn().mockResolvedValueOnce({ ok: true, json: async () => [] }).mockRejectedValueOnce(new Error('offline'))
  vi.stubGlobal('fetch', fetch)
  render(<Editor />)
  const input = screen.getByLabelText('Search places in India')
  fireEvent.change(input, { target: { value: 'Missing place' } })
  fireEvent.click(screen.getByText('Search'))
  await screen.findByText('No places found')
  vi.mocked(Date.now).mockReturnValue(2000000002000)
  fireEvent.change(input, { target: { value: 'Offline place' } })
  fireEvent.click(screen.getByText('Search'))
  await waitFor(() => expect(screen.getByText(/Place search is unavailable/)).toBeTruthy())
})


test('public map keeps ten distinct geographic markers and supports zooming nearby pins', () => {
  const coordinates = [[19.35813, 73.78973], [19.3882, 73.7759], [19.6011, 73.7092], [19.5002, 73.7022],
    [17.6633, 73.6969], [17.7251, 73.8253], [19.0496, 73.5684], [18.5097, 73.4252], [18.1920, 72.9789], [19.3333, 73.7833]]
  const treks = coordinates.map(([lat, lng], id) => ({ id, lat, lng, title: `Trek ${id}`, category: 'forest' })) as TrekSummary[]
  render(<StrictMode><MemoryRouter><TrailMap treks={treks} /></MemoryRouter></StrictMode>)
  const positions: number[][] = []
  map.eachLayer(layer => { if (layer instanceof L.Marker) { const point = layer.getLatLng(); positions.push([point.lat, point.lng]) } })
  expect(positions).toEqual(coordinates)
  act(() => { map.setView(coordinates[0] as L.LatLngTuple, 13) })
  expect(map.getZoom()).toBe(13)
})
