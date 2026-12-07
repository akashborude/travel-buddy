import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useEffect, useId, useRef, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { TextInput } from '@/components/ui/Field'
import { PUNE } from '@/lib/constants'

type Location = { lat: number | null; lng: number | null }
type Place = { place_id: number; display_name: string; lat: string; lon: string }
const round = (value: number) => Number(value.toFixed(5))
const valid = (lat: number | null, lng: number | null): boolean => lat !== null && lng !== null && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180
const searchCache = new Map<string, Place[]>()
let lastSearch = 0

export function LocationPicker({ lat, lng, onChange }: Location & { onChange: (location: Location) => void }) {
  const id = useId()
  const container = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const marker = useRef<L.Marker | null>(null)
  const current = useRef({ lat, lng, onChange })
  current.current = { lat, lng, onChange }
  const request = useRef<AbortController | null>(null)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<Place[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!container.current) return
    const initial = current.current
    const located = valid(initial.lat, initial.lng)
    const instance = L.map(container.current, { scrollWheelZoom: false }).setView(
      located ? [initial.lat!, initial.lng!] : [PUNE.lat, PUNE.lng], located ? 13 : 8,
    )
    map.current = instance
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(instance)
    instance.on('click', (event: L.LeafletMouseEvent) => {
      current.current.onChange({ lat: round(event.latlng.lat), lng: round(event.latlng.wrap().lng) })
    })
    const observer = new ResizeObserver(() => instance.invalidateSize())
    observer.observe(container.current)
    return () => {
      observer.disconnect()
      request.current?.abort()
      request.current = null
      instance.remove()
      map.current = null
      marker.current = null
    }
  }, [])

  useEffect(() => {
    const instance = map.current
    if (!instance) return
    if (!valid(lat, lng)) {
      marker.current?.remove()
      marker.current = null
      return
    }
    const point: L.LatLngTuple = [lat!, lng!]
    if (!marker.current) {
      marker.current = L.marker(point, {
        draggable: true, title: 'Trek location', alt: 'Trek location',
        icon: L.divIcon({ className: 'tb-location-marker', html: '<span aria-hidden="true"></span>', iconSize: [28, 36], iconAnchor: [14, 36] }),
      }).addTo(instance)
      marker.current.on('dragend', () => {
        const position = marker.current!.getLatLng().wrap()
        current.current.onChange({ lat: round(position.lat), lng: round(position.lng) })
      })
    } else marker.current.setLatLng(point)
    instance.panTo(point, { animate: false })
  }, [lat, lng])

  const search = async () => {
    const term = query.trim()
    if (!term || request.current) return
    const cached = searchCache.get(term.toLowerCase())
    if (cached) { setResults(cached); setError(''); return }
    if (Date.now() - lastSearch < 1000) { setError('Please wait a moment before searching again.'); return }
    const controller = new AbortController()
    request.current = controller
    lastSearch = Date.now()
    setBusy(true)
    setError('')
    setResults(null)
    try {
      const params = new URLSearchParams({ q: term, format: 'jsonv2', countrycodes: 'in', limit: '5', 'accept-language': 'en' })
      const response = await fetch(`https://nominatim.openstreetmap.org/search?${params}`, { signal: controller.signal })
      if (!response.ok) throw new Error('Search failed')
      const data: Place[] = await response.json()
      if (!Array.isArray(data)) throw new Error('Invalid results')
      const places = data.filter(place => typeof place.display_name === 'string' && valid(Number(place.lat), Number(place.lon))).slice(0, 5)
      if (controller.signal.aborted) return
      searchCache.set(term.toLowerCase(), places)
      setResults(places)
    } catch {
      if (!controller.signal.aborted) setError('Place search is unavailable. Please try again or choose a point on the map.')
    } finally {
      if (request.current === controller) { request.current = null; setBusy(false) }
    }
  }

  return (
    <section className="min-w-0 space-y-3 md:col-span-2" aria-labelledby={`${id}-title`}>
      <h2 id={`${id}-title`} className="font-display text-lg font-bold">Trek location</h2>
      <p className="text-xs text-muted-foreground">Search for a place, click the map, or drag the pin. Location is optional.</p>
      <div className="flex items-end gap-2">
        <TextInput label="Search places in India" wrapperClassName="min-w-0 flex-1" value={query} onChange={event => setQuery(event.target.value)}
          onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); void search() } }} />
        <Button type="button" variant="outline" disabled={busy || !query.trim()} onClick={() => void search()}>{busy ? 'Searching...' : 'Search'}</Button>
      </div>
      <div aria-live="polite">
        {error && <p className="text-sm text-danger">{error}</p>}
        {results?.length === 0 && <p className="text-sm text-muted-foreground">No places found</p>}
      </div>
      {!!results?.length && <ul className="overflow-hidden rounded-md border border-border">
        {results.map(place => <li key={place.place_id} className="border-b border-border last:border-0">
          <button type="button" className="w-full break-words px-3 py-2 text-left text-sm hover:bg-surface-sunken" onClick={() => {
            const location = { lat: round(Number(place.lat)), lng: round(Number(place.lon)) }
            onChange(location)
            map.current?.setView([location.lat, location.lng], 14)
            setResults(null)
          }}>{place.display_name}</button>
        </li>)}
      </ul>}
      <div ref={container} className="tb-location-map relative isolate z-0 h-80 w-full rounded-md border border-border" aria-label="Choose trek location on map" />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <a className="text-xs underline" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">Search data © OpenStreetMap contributors</a>
        <Button type="button" size="sm" variant="outline" onClick={() => { onChange({ lat: null, lng: null }); map.current?.setView([PUNE.lat, PUNE.lng], 8) }}>Clear location</Button>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <TextInput label="Latitude" type="number" step="0.00001" min={-90} max={90} value={lat ?? ''} onChange={event => onChange({ lat: event.target.value === '' ? null : round(Number(event.target.value)), lng })} />
        <TextInput label="Longitude" type="number" step="0.00001" min={-180} max={180} value={lng ?? ''} onChange={event => onChange({ lat, lng: event.target.value === '' ? null : round(Number(event.target.value)) })} />
      </div>
    </section>
  )
}
