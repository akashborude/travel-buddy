import { Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { Button } from '@/components/ui/Button'
import { inputClass } from '@/components/ui/Field'
import { EmptyState, ErrorState, PageLoader } from '@/components/ui/Feedback'
import { useApi } from '@/hooks/useApi'
import { cn } from '@/lib/cn'
import { STATUS_META } from '@/lib/constants'
import type { OrderAdmin, OrderPage, OrderStatus } from '@/lib/types'
import { AdminTitle, useAdmin } from './AdminLayout'
import { OrderCard } from './OrderCard'

const PAGE_SIZE = 20

export default function Orders() {
  const [params, setParams] = useSearchParams()
  const status = params.get('status') ?? ''
  const page = Math.max(1, Number(params.get('page') ?? '1') || 1)
  const [q, setQ] = useState(params.get('q') ?? '')
  const [debounced, setDebounced] = useState(q)
  const { refreshCounts } = useAdmin()

  useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 300)
    return () => clearTimeout(t)
  }, [q])

  const qs = new URLSearchParams({ page: String(page), page_size: String(PAGE_SIZE) })
  if (status) qs.set('status', status)
  if (debounced) qs.set('q', debounced)
  const { data, error, loading, reload, setData } = useApi<OrderPage>(`/admin/orders?${qs.toString()}`, { cacheable: false })

  const update = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    if (key !== 'page') next.delete('page')
    setParams(next, { replace: true })
  }

  const onChange = (o: OrderAdmin) => {
    if (data) setData({ ...data, items: data.items.map((x) => (x.id === o.id ? o : x)) })
    refreshCounts()
  }

  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1

  return (
    <>
      <AdminTitle title="Bookings" />
      <label className="relative mb-4 block">
        <span className="sr-only">Search</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search code, name, phone, email or UTR" className={cn(inputClass, 'h-11 pl-9')} />
      </label>
      <div className="scrollbar-none mb-6 flex gap-2 overflow-x-auto">
        {(['', ...Object.keys(STATUS_META)] as Array<OrderStatus | ''>).map((s) => (
          <button key={s || 'all'} type="button" onClick={() => update('status', s)} aria-pressed={status === s} className={cn('shrink-0 rounded-full border px-3 py-1.5 text-sm font-semibold', status === s ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-surface')}>
            {s ? STATUS_META[s].label : 'All'}
          </button>
        ))}
      </div>

      {loading && !data ? (
        <PageLoader />
      ) : error && !data ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !data || data.items.length === 0 ? (
        <EmptyState title="No bookings found" />
      ) : (
        <>
          <p className="mb-3 text-sm text-muted-foreground">{data.total} booking(s)</p>
          <div className="grid gap-4 xl:grid-cols-2">
            {data.items.map((o) => (
              <OrderCard key={o.id} order={o} onChange={onChange} />
            ))}
          </div>
          {pages > 1 && (
            <div className="mt-6 flex items-center justify-center gap-3">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => update('page', String(page - 1))}>
                Previous
              </Button>
              <span className="text-sm">
                Page {page} of {pages}
              </span>
              <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => update('page', String(page + 1))}>
                Next
              </Button>
            </div>
          )}
        </>
      )}
    </>
  )
}
