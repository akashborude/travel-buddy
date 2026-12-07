import { Link } from 'react-router'

export function Logo({ to = '/', compact = false }: { to?: string; compact?: boolean }) {
  return (
    <Link to={to} className="flex items-center gap-2" aria-label="TravelBuddy home">
      <img src="/favicon.svg" alt="" className="size-9" width={36} height={36} />
      <span className="leading-none">
        <span className="block font-display text-lg font-extrabold">TravelBuddy</span>
        {!compact && <span className="block whitespace-nowrap text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">Pune · Sahyadri · Treks</span>}
      </span>
    </Link>
  )
}
