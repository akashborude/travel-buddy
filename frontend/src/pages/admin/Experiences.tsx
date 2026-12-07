import { Check, Trash2, X } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/Button'
import { Badge, EmptyState, ErrorState, PageLoader } from '@/components/ui/Feedback'
import { clearApiCache, useApi } from '@/hooks/useApi'
import { api, errorMessage } from '@/lib/api'
import { cn } from '@/lib/cn'
import { formatDateTime } from '@/lib/format'
import type { Experience, TrekSummary } from '@/lib/types'
import { AdminTitle, useAdmin } from './AdminLayout'

export default function Experiences() {
  const [filter, setFilter] = useState<'pending' | 'approved'>('pending')
  const { data, error, loading, reload } = useApi<Experience[]>(`/admin/experiences?approved=${filter === 'approved'}`, { cacheable: false })
  const treks = useApi<TrekSummary[]>('/admin/treks')
  const { refreshCounts } = useAdmin()
  const trekName = (id: number) => treks.data?.find((t) => t.id === id)?.title ?? `Trek #${id}`

  const act = async (e: Experience, action: 'approve' | 'hide' | 'delete') => {
    try {
      if (action === 'delete') {
        if (!window.confirm('Delete this story permanently?')) return
        await api.del(`/admin/experiences/${e.id}`)
      } else {
        await api.patch(`/admin/experiences/${e.id}`, { approved: action === 'approve' })
      }
      clearApiCache()
      refreshCounts()
      reload()
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  return (
    <>
      <AdminTitle title="Stories & reviews" />
      <div className="mb-6 flex rounded-md border border-border bg-surface p-1 sm:w-fit">
        {(['pending', 'approved'] as const).map((f) => (
          <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)} className={cn('flex-1 rounded px-4 py-1.5 text-sm font-semibold capitalize', filter === f ? 'bg-primary text-primary-foreground' : 'text-muted-foreground')}>
            {f}
          </button>
        ))}
      </div>
      {loading && !data ? (
        <PageLoader />
      ) : error && !data ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !data || data.length === 0 ? (
        <EmptyState title={filter === 'pending' ? 'Nothing to review' : 'No published stories yet'} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {data.map((e) => (
            <article key={e.id} className="rounded-lg border border-border bg-surface p-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold">{e.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {trekName(e.trek_id)} · {formatDateTime(e.created_at)}
                  </p>
                </div>
                <Badge tone={e.approved ? 'success' : 'warning'}>{'★'.repeat(e.rating)}</Badge>
              </div>
              <p className="mt-3 whitespace-pre-line text-sm">{e.body}</p>
              <div className="mt-4 flex gap-2">
                {e.approved ? (
                  <Button size="sm" variant="outline" onClick={() => act(e, 'hide')}>
                    <X className="size-4" aria-hidden /> Unpublish
                  </Button>
                ) : (
                  <Button size="sm" onClick={() => act(e, 'approve')}>
                    <Check className="size-4" aria-hidden /> Publish
                  </Button>
                )}
                <Button size="sm" variant="danger" onClick={() => act(e, 'delete')}>
                  <Trash2 className="size-4" aria-hidden /> Delete
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}
    </>
  )
}
