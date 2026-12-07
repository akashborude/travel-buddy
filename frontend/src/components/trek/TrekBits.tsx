import { HurryBadge } from './HurryBadge'
import { Castle, Droplets, Minus, Mountain, Plus, Tent, Trees, Waves, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/cn'
import { CATEGORY_META, DIFFICULTY_LABEL } from '@/lib/constants'
import { dayParts, formatINR } from '@/lib/format'
import type { BatchPublic, Category, Difficulty } from '@/lib/types'

export const CATEGORY_ICON: Record<Category, LucideIcon> = {
  waterfall: Droplets,
  fort: Castle,
  hill: Mountain,
  forest: Trees,
  camping: Tent,
  beach: Waves,
}

export function CategoryChip({ category, className }: { category: Category; className?: string }) {
  const Icon = CATEGORY_ICON[category]
  const meta = CATEGORY_META[category]
  return (
    <span
      className={cn('inline-flex items-center gap-1 rounded-sm px-2 py-0.5 text-xs font-bold uppercase tracking-wide', className)}
      style={{ color: `light-dark(${meta.light}, ${meta.dark})`, backgroundColor: `color-mix(in srgb, light-dark(${meta.light}, ${meta.dark}) 14%, transparent)` }}
    >
      <Icon className="size-3.5" aria-hidden /> {meta.label}
    </span>
  )
}

export function DifficultyChip({ difficulty }: { difficulty: Difficulty }) {
  const dots = difficulty === 'easy' ? 1 : difficulty === 'moderate' ? 2 : 3
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
      <span className="flex gap-0.5" aria-hidden>
        {[1, 2, 3].map((i) => (
          <span key={i} className={cn('h-2.5 w-1.5 rounded-full', i <= dots ? 'bg-primary' : 'bg-border')} />
        ))}
      </span>
      {DIFFICULTY_LABEL[difficulty]}
    </span>
  )
}

export function SeatMeter({ left, total }: { left: number; total: number }) {
  const filled = total > 0 ? (total - left) / total : 1
  const tone = left === 0 ? 'bg-danger' : filled >= 0.7 ? 'bg-warning' : 'bg-success'
  const label = left === 0 ? 'Sold out' : left <= 5 ? `Only ${left} left!` : `${left} seats left`
  return (
    <div className="flex items-center gap-2" aria-label={label}>
      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-surface-sunken">
        <div className={cn('h-full rounded-full', tone)} style={{ width: `${Math.min(100, Math.round(filled * 100))}%` }} />
      </div>
      <span className={cn('text-xs font-semibold', left <= 5 ? 'text-warning' : 'text-muted-foreground')}>{label}</span>
    </div>
  )
}

export function BatchPicker({ batches, selectedId, onSelect }: { batches: BatchPublic[]; selectedId: number | null; onSelect: (b: BatchPublic) => void }) {
  return (
    <div className="scrollbar-none -mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-1" role="radiogroup" aria-label="Choose a batch date">
      {batches.map((b) => {
        const { day, month } = dayParts(b.start_date)
        const soldOut = b.seats_left === 0
        const selected = b.id === selectedId
        return (
          <button
            key={b.id}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={soldOut}
            onClick={() => onSelect(b)}
            className={cn(
              'flex min-w-24 snap-start flex-col items-center rounded-md border px-3 py-2 text-center transition',
              selected ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-surface-raised hover:border-primary',
              soldOut && 'cursor-not-allowed line-through opacity-50',
            )}
          >
            {b.is_this_weekend && <HurryBadge compact />}
            <span className="font-display text-2xl font-bold leading-none">{day}</span>
            <span className="text-xs font-bold tracking-wider">{month}</span>
            <span className="mt-1 text-xs tabular">{formatINR(b.price)}</span>
            <span className={cn('text-[11px]', selected ? 'opacity-90' : 'text-muted-foreground')}>{soldOut ? 'Full' : `${b.seats_left} left`}</span>
          </button>
        )
      })}
    </div>
  )
}

export function PaxStepper({ value, max, onChange, label = 'Number of people' }: { value: number; max: number; onChange: (v: number) => void; label?: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="sr-only">{label}</span>
      <button type="button" aria-label="Remove a person" className="grid size-10 place-items-center rounded-md border border-border bg-surface-raised disabled:opacity-40" onClick={() => onChange(value - 1)} disabled={value <= 1}>
        <Minus className="size-4" aria-hidden />
      </button>
      <output className="w-8 text-center font-display text-2xl font-bold tabular" aria-live="polite">
        {value}
      </output>
      <button type="button" aria-label="Add a person" className="grid size-10 place-items-center rounded-md border border-border bg-surface-raised disabled:opacity-40" onClick={() => onChange(value + 1)} disabled={value >= max}>
        <Plus className="size-4" aria-hidden />
      </button>
    </div>
  )
}

export function Price({ amount, per = true, className }: { amount: number; per?: boolean; className?: string }) {
  return (
    <span className={cn('font-display text-2xl font-bold tabular', className)}>
      {formatINR(amount)}
      {per && <span className="ml-1 font-sans text-xs font-medium text-muted-foreground">/person</span>}
    </span>
  )
}
