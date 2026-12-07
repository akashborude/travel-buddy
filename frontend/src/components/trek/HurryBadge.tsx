import { Flame } from 'lucide-react'
import { cn } from '@/lib/cn'

/** Only render for REAL weekend batches with seats (backend flag `is_this_weekend`). No fake scarcity. */
export function HurryBadge({ seatsLeft, compact = false, className }: { seatsLeft?: number; compact?: boolean; className?: string }) {
  const few = typeof seatsLeft === 'number' && seatsLeft > 0 && seatsLeft <= 10
  const label = compact ? 'This weekend' : 'Hurry up!! Limited seats remaining'
  return (
    <span
      className={cn(
        'inline-flex max-w-full items-center gap-1 rounded-full bg-danger px-2.5 py-1 text-[11px] font-bold leading-none text-white shadow-paper motion-safe:animate-pulse',
        className,
      )}
      role="status"
    >
      <Flame className="size-3.5 shrink-0" aria-hidden />
      <span className="truncate">
        {label}
        {few && ` · only ${seatsLeft} left`}
      </span>
    </span>
  )
}
