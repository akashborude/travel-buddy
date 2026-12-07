import { Users } from 'lucide-react'
import { useApi } from '@/hooks/useApi'
import { formatINR } from '@/lib/format'
import type { GroupOffer } from '@/lib/types'

export function offerFor(offers: GroupOffer[], pax: number): GroupOffer | undefined {
  return offers.find((o) => pax >= o.min_pax && (o.max_pax === null || pax <= o.max_pax))
}

export function ruleLabel(o: GroupOffer) {
  if (o.max_pax === null) return `${o.min_pax}+ people`
  if (o.min_pax === o.max_pax) return `${o.min_pax} people`
  return `${o.min_pax}–${o.max_pax} people`
}

/** Under the trek booking card: lists group codes and tells the visitor what they'd save. */
export function GroupOffers({ slug, pax, unitPrice }: { slug: string; pax: number; unitPrice: number }) {
  const { data } = useApi<GroupOffer[]>(`/treks/${encodeURIComponent(slug)}/group-offers`)
  const offers = data ?? []
  if (offers.length === 0) return null
  const match = offerFor(offers, pax)
  const saving = match ? Math.floor((unitPrice * pax * match.percent) / 100) : 0
  return (
    <div className="rounded-lg border border-dashed border-border bg-surface-sunken/60 p-3 text-sm">
      <p className="flex items-center gap-1.5 font-semibold">
        <Users className="size-4" aria-hidden /> Group offers
      </p>
      <ul className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
        {offers.map((o) => (
          <li key={o.code}>
            {ruleLabel(o)} → <span className="font-mono font-bold text-foreground">{o.code}</span> {o.percent}% off
          </li>
        ))}
      </ul>
      {match && saving > 0 && (
        <p className="mt-2 font-semibold text-success">
          Use code <span className="font-mono">{match.code}</span> at checkout to save {formatINR(saving)}
        </p>
      )}
    </div>
  )
}
