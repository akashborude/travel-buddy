import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'

export function PaperCard({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn('rounded-lg border border-border bg-surface shadow-paper', className)}>{children}</div>
}

export function ScriptHeading({ children, className, as: Tag = 'h2' }: { children: ReactNode; className?: string; as?: 'h1' | 'h2' | 'h3' }) {
  return (
    <Tag className={cn('font-script font-bold leading-tight text-heading', className)}>
      {children}
      <svg className="mt-1 block h-2 w-24 text-accent" viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden>
        <path d="M1 5 C 20 1, 40 8, 60 4 S 90 2, 99 5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      </svg>
    </Tag>
  )
}

/** Deterministic tilt from an id so polaroids don't jump around between renders. */
export function tiltFor(seed: number, max = 3) {
  const x = Math.sin(seed * 9301 + 49297) * 233280
  return ((x - Math.floor(x)) * 2 - 1) * max
}

export function Polaroid({ children, caption, seed = 1, className, tape = true }: { children: ReactNode; caption?: string; seed?: number; className?: string; tape?: boolean }) {
  return (
    <figure
      className={cn('relative rounded-polaroid bg-polaroid p-2 pb-3 text-[#1C1A16] shadow-polaroid transition-transform duration-300 hover:rotate-0', className)}
      style={{ transform: `rotate(${tiltFor(seed).toFixed(2)}deg)` }}
    >
      {tape && <span className="absolute -top-2 left-1/2 h-5 w-16 -translate-x-1/2 rotate-[-4deg] bg-accent/60" aria-hidden />}
      <div className="overflow-hidden">{children}</div>
      {caption && <figcaption className="mt-2 truncate text-center font-script text-lg">{caption}</figcaption>}
    </figure>
  )
}

export function Stamp({ className, label = 'CONFIRMED' }: { className?: string; label?: string }) {
  return (
    <svg viewBox="0 0 200 200" className={cn('text-stamp mix-blend-multiply dark:mix-blend-screen', className)} role="img" aria-label={`TravelBuddy stamp: ${label}`}>
      <defs>
        <path id="stamp-circle" d="M100,100 m-72,0 a72,72 0 1,1 144,0 a72,72 0 1,1 -144,0" />
      </defs>
      <circle cx="100" cy="100" r="92" fill="none" stroke="currentColor" strokeWidth="5" />
      <circle cx="100" cy="100" r="58" fill="none" stroke="currentColor" strokeWidth="2" />
      <text fill="currentColor" fontSize="17" fontWeight="700" letterSpacing="3" fontFamily="var(--font-sans)">
        <textPath href="#stamp-circle">TRAVELBUDDY • EXPLORE MORE • PUNE •</textPath>
      </text>
      <path d="M62 118 L88 82 L100 98 L114 76 L140 118 Z" fill="currentColor" opacity=".9" />
      <text x="100" y="140" textAnchor="middle" fill="currentColor" fontSize="15" fontWeight="800" letterSpacing="2" fontFamily="var(--font-sans)">
        {label}
      </text>
    </svg>
  )
}

/** Illustrated Sahyadri placeholder used when a trek has no photo yet. */
export function MountainArt({ seed = 1, className }: { seed?: number; className?: string }) {
  const hue = [150, 160, 140, 170, 30][seed % 5]
  return (
    <svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" className={cn('size-full', className)} aria-hidden>
      <defs>
        <linearGradient id={`sky-${seed}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#FFC93C" />
          <stop offset="1" stopColor={`hsl(${hue} 35% 75%)`} />
        </linearGradient>
      </defs>
      <rect width="400" height="300" fill={`url(#sky-${seed})`} />
      <circle cx={260 + (seed % 3) * 30} cy="95" r="34" fill="#FFF3C4" opacity=".9" />
      <path d="M0 210 L70 120 L120 170 L190 90 L250 160 L320 110 L400 180 V300 H0Z" fill={`hsl(${hue} 30% 45%)`} />
      <path d="M0 240 L60 190 L130 230 L210 160 L290 220 L360 190 L400 210 V300 H0Z" fill={`hsl(${hue} 40% 28%)`} />
      <path d="M0 270 Q100 240 200 268 T400 260 V300 H0Z" fill={`hsl(${hue} 45% 18%)`} />
    </svg>
  )
}

export function CoverImage({ url, alt, seed, className }: { url: string; alt: string; seed: number; className?: string }) {
  if (!url) return <MountainArt seed={seed} className={className} />
  return <img src={url} alt={alt} loading="lazy" decoding="async" className={cn('size-full object-cover', className)} />
}

export function TicketStub({ children, className, header }: { children: ReactNode; className?: string; header?: ReactNode }) {
  return (
    <div className={cn('overflow-hidden rounded-lg border border-border bg-surface-raised shadow-paper', className)}>
      {header && <div className="bg-primary px-4 py-3 text-primary-foreground">{header}</div>}
      <div className="perforation h-3" aria-hidden />
      <div className="p-4 sm:p-6">{children}</div>
    </div>
  )
}
