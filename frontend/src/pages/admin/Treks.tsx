import { Archive, Pencil, Plus, RotateCcw } from 'lucide-react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { CoverImage } from '@/components/journal/Journal'
import { CategoryChip } from '@/components/trek/TrekBits'
import { buttonClass } from '@/components/ui/Button'
import { Badge, EmptyState, ErrorState, PageLoader } from '@/components/ui/Feedback'
import { clearApiCache, useApi } from '@/hooks/useApi'
import { api, errorMessage } from '@/lib/api'
import { formatDate, formatINR, img } from '@/lib/format'
import type { TrekSummary } from '@/lib/types'
import { AdminTitle } from './AdminLayout'

export default function Treks() {
  const { data, error, loading, reload } = useApi<TrekSummary[]>('/admin/treks', { cacheable: false })

  const run = async (fn: () => Promise<unknown>, msg: string) => {
    try {
      await fn()
      clearApiCache()
      toast.success(msg)
      reload()
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }
  const archive = (t: TrekSummary) => {
    if (window.confirm(`Archive "${t.title}"? It will be hidden from the website. Bookings and photos are kept.`)) void run(() => api.del(`/admin/treks/${t.id}`), 'Trek archived')
  }
  const restore = (t: TrekSummary) => void run(() => api.post(`/admin/treks/${t.id}/restore`), 'Trek restored')

  return (
    <>
      <AdminTitle title="Treks">
        <Link to="/admin/treks/new" className={buttonClass('cta', 'md')}>
          <Plus className="size-4" aria-hidden /> New trek
        </Link>
      </AdminTitle>
      {loading && !data ? (
        <PageLoader />
      ) : error && !data ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !data || data.length === 0 ? (
        <EmptyState title="No treks yet">Create your first trek, then add dated batches.</EmptyState>
      ) : (
        <div className="overflow-hidden rounded-lg border border-border bg-surface">
          {data.map((t) => (
            <div key={t.id} className="flex flex-wrap items-center gap-3 border-b border-border p-3 last:border-b-0">
              <div className="size-14 shrink-0 overflow-hidden rounded-md">
                <CoverImage url={img(t.cover_url, 120)} alt="" seed={t.id} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 font-semibold">
                  {t.title} {t.is_archived && <Badge>Archived</Badge>} {t.is_featured && <Badge tone="warning">Featured</Badge>}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                  <CategoryChip category={t.category} />
                  <span>{formatINR(t.base_price)}</span>
                  <span>{t.upcoming_batches} upcoming batch(es)</span>
                  {t.next_batch && <span>Next: {formatDate(t.next_batch.start_date)}</span>}
                </div>
              </div>
              <div className="flex gap-2">
                <Link to={`/admin/treks/${t.id}`} className={buttonClass('outline', 'sm')}>
                  <Pencil className="size-4" aria-hidden /> Edit
                </Link>
                <Link to={`/admin/coupons?trek=${t.id}`} className={buttonClass('outline', 'sm')}>Coupons</Link>
                <Link to={`/admin/batches?trek=${t.id}`} className={buttonClass('outline', 'sm')}>
                  Batches
                </Link>
                <Link to="/admin/photos" className={buttonClass('outline', 'sm')}>
                  Photos
                </Link>
                {t.is_archived ? (
                  <button type="button" className={buttonClass('ghost', 'sm')} onClick={() => restore(t)}>
                    <RotateCcw className="size-4" aria-hidden /> Restore
                  </button>
                ) : (
                  <button type="button" className={buttonClass('danger', 'sm')} onClick={() => archive(t)} aria-label={`Archive ${t.title}`}>
                    <Archive className="size-4" aria-hidden />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  )
}
