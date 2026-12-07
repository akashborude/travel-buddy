import { motion, useScroll, useSpring, useTransform } from 'motion/react'
import { useMemo, useRef } from 'react'
import type { ItineraryStop } from '@/lib/types'

const W = 600
const H = 220
const PAD = { top: 30, bottom: 50, x: 30 }

/** Itinerary drawn as an elevation profile. A hiker walks the trail as you scroll. */
export function ElevationProfile({ stops }: { stops: ItineraryStop[] }) {
  const ref = useRef<HTMLDivElement | null>(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 85%', 'end 40%'] })
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 24 })

  const points = useMemo(() => {
    if (stops.length === 0) return []
    const alts = stops.map((s) => s.altitude_m || 0)
    const min = Math.min(...alts)
    const span = Math.max(...alts) - min || 1
    const step = stops.length > 1 ? (W - PAD.x * 2) / (stops.length - 1) : 0
    return stops.map((s, i) => ({
      x: PAD.x + i * step,
      y: PAD.top + (1 - ((s.altitude_m || 0) - min) / span) * (H - PAD.top - PAD.bottom),
      stop: s,
    }))
  }, [stops])

  const xs = points.length > 1 ? points.map((p) => p.x) : [PAD.x, PAD.x]
  const ys = points.length > 1 ? points.map((p) => p.y) : [H / 2, H / 2]
  const inputs = points.length > 1 ? points.map((_, i) => i / (points.length - 1)) : [0, 1]
  const cx = useTransform(progress, inputs, xs)
  const cy = useTransform(progress, inputs, ys)

  if (points.length < 2) return null

  const line = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
  const area = `${line} L${points[points.length - 1].x},${H - PAD.bottom + 10} L${points[0].x},${H - PAD.bottom + 10} Z`
  const anchor = (i: number) => (i === 0 ? 'start' : i === points.length - 1 ? 'end' : 'middle')

  return (
    <div ref={ref} className="rounded-lg border border-border bg-surface p-3 sm:p-4">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label="Trek elevation profile">
        <defs>
          <linearGradient id="elev-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--success)" stopOpacity="0.45" />
            <stop offset="1" stopColor="var(--success)" stopOpacity="0.03" />
          </linearGradient>
        </defs>
        <path d={area} fill="url(#elev-fill)" />
        <path d={line} fill="none" stroke="var(--primary)" strokeWidth="3" strokeLinejoin="round" />
        {points.map((p, i) => (
          <g key={i}>
            <circle cx={p.x} cy={p.y} r="7" fill="var(--surface)" stroke="var(--primary)" strokeWidth="3" />
            <text x={p.x} y={H - PAD.bottom + 28} textAnchor={anchor(i)} fontSize="13" fontWeight="700" fill="var(--foreground)">
              {p.stop.label.length > 18 ? `${p.stop.label.slice(0, 17)}…` : p.stop.label}
            </text>
            <text x={p.x} y={H - PAD.bottom + 44} textAnchor={anchor(i)} fontSize="11" fill="var(--muted-foreground)">
              {p.stop.altitude_m} m{p.stop.time ? ` · ${p.stop.time}` : ''}
            </text>
          </g>
        ))}
        <motion.circle cx={cx} cy={cy} r="11" fill="var(--cta)" stroke="var(--cta-foreground)" strokeWidth="2.5" />
        <motion.text x={cx} y={cy} dy="-16" textAnchor="middle" fontSize="18" aria-hidden>
          🥾
        </motion.text>
      </svg>
    </div>
  )
}
