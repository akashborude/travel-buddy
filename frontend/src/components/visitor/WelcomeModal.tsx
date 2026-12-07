import { Link } from 'react-router'
import { CoverImage } from '@/components/journal/Journal'
import { HurryBadge } from '@/components/trek/HurryBadge'
import { buttonClass } from '@/components/ui/Button'
import { Modal } from '@/components/ui/Modal'
import { useApi } from '@/hooks/useApi'
import { formatDate, formatINR, img } from '@/lib/format'
import type { TrekSummary } from '@/lib/types'
import { firstName } from '@/store/visitorSlice'

export function WelcomeModal({ open, name, onClose }: { open: boolean; name: string; onClose: () => void }) {
  const { data } = useApi<TrekSummary[]>(open ? '/treks' : null)
  const upcoming = (data ?? []).filter((t) => t.next_batch)
  const weekend = upcoming.filter((t) => t.next_batch?.is_this_weekend)
  const picks = (weekend.length ? weekend : upcoming.sort((a, b) => (a.next_batch?.start_date ?? '').localeCompare(b.next_batch?.start_date ?? ''))).slice(0, 3)

  return (
    <Modal open={open} onClose={onClose} title={`Hey ${firstName(name)}! Ready for an adventure this weekend?`}>
      <p className="text-sm text-muted-foreground">Seats for this weekend's treks are filling up — book yours soon.</p>
      {picks.length > 0 && (
        <ul className="mt-4 space-y-2">
          {picks.map((t) => (
            <li key={t.id}>
              <Link to={`/treks/${t.slug}`} onClick={onClose} className="flex items-center gap-3 rounded-lg border border-border bg-surface-raised p-2 hover:border-primary">
                <span className="size-14 shrink-0 overflow-hidden rounded-md">
                  <CoverImage url={img(t.cover_url, 160)} alt="" seed={t.id} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-display font-bold">{t.title}</span>
                  <span className="block text-xs text-muted-foreground">
                    {t.next_batch && formatDate(t.next_batch.start_date)} · {formatINR(t.next_batch?.price ?? t.base_price)}
                  </span>
                  {t.next_batch?.is_this_weekend && <HurryBadge compact seatsLeft={t.next_batch.seats_left} className="mt-1" />}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-4 text-sm font-semibold text-heading">Coming with friends? Save up to 10% with group codes.</p>
      <div className="mt-5 grid grid-cols-2 gap-2">
        <Link to="/treks" onClick={onClose} className={buttonClass('cta', 'md')}>
          Explore treks
        </Link>
        <button type="button" onClick={onClose} className={buttonClass('outline', 'md')}>
          Close
        </button>
      </div>
    </Modal>
  )
}
