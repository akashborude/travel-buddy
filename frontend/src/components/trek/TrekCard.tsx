import { ArrowRight, Calendar, Clock, Image as ImageIcon } from 'lucide-react'
import { Link } from 'react-router'
import { CoverImage, Polaroid } from '@/components/journal/Journal'
import { formatDate, formatDateRange, img } from '@/lib/format'
import type { BatchWithTrek, TrekSummary } from '@/lib/types'
import { HurryBadge } from './HurryBadge'
import { CategoryChip, DifficultyChip, Price } from './TrekBits'

export function TrekCard({ trek }: { trek: TrekSummary }) {
  const nb = trek.next_batch
  return (
    <Link to={`/treks/${trek.slug}`} className="group block focus-visible:outline-none">
      <Polaroid seed={trek.id} tape={false} className="h-full group-focus-visible:ring-2 group-focus-visible:ring-ring">
        <div className="relative aspect-[4/3]">
          <CoverImage url={img(trek.cover_url, 600)} alt={trek.title} seed={trek.id} className="transition duration-500 group-hover:scale-105" />
          {nb?.is_this_weekend && <HurryBadge seatsLeft={nb.seats_left} className="absolute bottom-2 right-2" />}
          {nb && <span className="absolute left-2 top-2 rounded-sm bg-[#1C1A16]/80 px-2 py-1 text-xs font-bold text-[#F5B700]">{formatDate(nb.start_date)}</span>}
        </div>
        <div className="space-y-2 px-1 pt-3">
          <CategoryChip category={trek.category} />
          <h3 className="font-display text-lg font-bold leading-snug">{trek.title}</h3>
          <div className="flex items-center gap-3 text-xs text-[#6B6355]">
            <DifficultyChip difficulty={trek.difficulty} />
            <span className="inline-flex items-center gap-1">
              <Clock className="size-3.5" aria-hidden /> {trek.duration_label}
            </span>
          </div>
          <div className="flex items-end justify-between pt-1">
            <Price amount={nb?.price ?? trek.base_price} className="text-xl" />
            <span className="grid size-9 place-items-center rounded-full bg-[#F5B700] text-[#1C1A16] transition group-hover:translate-x-1" aria-hidden>
              <ArrowRight className="size-4" />
            </span>
          </div>
          {!nb && <p className="text-xs font-semibold text-[#B23A3A]">New dates coming soon</p>}
        </div>
      </Polaroid>
    </Link>
  )
}

export function PastBatchCard({ batch }: { batch: BatchWithTrek }) {
  return (
    <Link to={`/stories/${batch.id}`} className="group block">
      <Polaroid seed={batch.id + 7} caption={batch.trek.title}>
        <div className="relative aspect-square">
          <CoverImage url={img(batch.cover_url || batch.trek.cover_url, 500)} alt={`${batch.trek.title} batch`} seed={batch.trek.id} />
          {batch.photo_count > 0 && (
            <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-sm bg-[#1C1A16]/75 px-2 py-1 text-xs font-bold text-white">
              <ImageIcon className="size-3.5" aria-hidden /> +{batch.photo_count}
            </span>
          )}
        </div>
      </Polaroid>
      <p className="mt-2 flex items-center justify-center gap-1 text-xs text-muted-foreground">
        <Calendar className="size-3.5" aria-hidden /> {formatDateRange(batch.start_date, batch.end_date)}
      </p>
    </Link>
  )
}
