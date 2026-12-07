import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { MapPin, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { CoverImage, Polaroid } from '@/components/journal/Journal'
import { cn } from '@/lib/cn'
import { CATEGORY_META, PUNE } from '@/lib/constants'
import { formatDate, img } from '@/lib/format'
import type { TrekSummary } from '@/lib/types'
import { Price } from './TrekBits'

/** Geographic trail map with keyboard-accessible pins and trek previews. */
export function TrailMap({ treks, className }: { treks: TrekSummary[]; className?: string }) {
  const [active, setActive] = useState<TrekSummary | null>(null)
  const located = useMemo(() => treks.filter((t) => t.lat !== null && t.lng !== null), [treks])

  const container = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)

  useEffect(() => {
    if (!container.current) return
    const instance = L.map(container.current, { scrollWheelZoom: false }).setView([PUNE.lat, PUNE.lng], 8)
    map.current = instance
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(instance)
    const observer = new ResizeObserver(() => instance.invalidateSize())
    observer.observe(container.current)
    return () => { observer.disconnect(); instance.remove(); map.current = null }
  }, [])

  useEffect(() => {
    const instance = map.current
    if (!instance) return
    const pins = L.layerGroup().addTo(instance)
    for (const trek of located) {
      L.marker([trek.lat!, trek.lng!], {
        title: `${trek.title}, ${CATEGORY_META[trek.category].label}`, alt: trek.title,
        icon: L.divIcon({ className: 'tb-location-marker', html: '<span aria-hidden="true"></span>', iconSize: [28, 36], iconAnchor: [14, 36] }),
      }).on('click', () => setActive(trek)).addTo(pins)
    }
    if (located.length) instance.fitBounds(L.latLngBounds([
      [PUNE.lat, PUNE.lng], ...located.map(trek => [trek.lat!, trek.lng!] as L.LatLngTuple),
    ]), { padding: [30, 40], maxZoom: 13 })
    return () => { pins.remove() }
  }, [located])

  return (
    <div className={cn('relative isolate overflow-hidden rounded-xl border border-border bg-map-land', className)}>
      <div ref={container} className="tb-location-map absolute inset-0 z-0" aria-label="Trek locations; zoom in to explore nearby pins" />
      <AnimatePresence>
        {active && (
          <motion.div key={active.id} initial={{ opacity: 0, y: 16, rotate: -4 }} animate={{ opacity: 1, y: 0, rotate: 0 }} exit={{ opacity: 0, y: 16 }} className="absolute bottom-10 right-3 z-30 w-56">
            <Polaroid seed={active.id} tape>
              <button type="button" onClick={() => setActive(null)} className="absolute right-3 top-3 z-10 grid size-7 place-items-center rounded-full bg-white/90 text-[#1C1A16]" aria-label="Close preview">
                <X className="size-4" aria-hidden />
              </button>
              <div className="aspect-[4/3]">
                <CoverImage url={img(active.cover_url, 400)} alt={active.title} seed={active.id} />
              </div>
              <div className="space-y-1 px-1 pt-2">
                <p className="font-display font-bold leading-tight">{active.title}</p>
                <p className="flex items-center gap-1 text-xs text-[#6B6355]">
                  <MapPin className="size-3" aria-hidden /> {active.region}
                  {active.next_batch && <> · {formatDate(active.next_batch.start_date)}</>}
                </p>
                <div className="flex items-center justify-between">
                  <Price amount={active.next_batch?.price ?? active.base_price} per={false} className="text-lg" />
                  <Link to={`/treks/${active.slug}`} className="rounded-md bg-[#1F4D3A] px-3 py-1.5 text-xs font-bold text-white">
                    View
                  </Link>
                </div>
              </div>
            </Polaroid>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
