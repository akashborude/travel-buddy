import { Download, MessageCircle, Phone, Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Button, buttonClass } from '@/components/ui/Button'
import { inputClass } from '@/components/ui/Field'
import { EmptyState, ErrorState, PageLoader } from '@/components/ui/Feedback'
import { useApi } from '@/hooks/useApi'
import { api, apiUrl, errorMessage } from '@/lib/api'
import { cn } from '@/lib/cn'
import { formatDateTime } from '@/lib/format'
import type { LeadAdmin, LeadPage, LeadStatus } from '@/lib/types'
import { AdminTitle, useAdmin } from './AdminLayout'

const PAGE_SIZE = 25
export const LEAD_STATUS_LABEL: Record<LeadStatus, string> = {
  new: 'New',
  contacted: 'Contacted',
  converted: 'Converted',
  not_interested: 'Not interested',
}
const TABS: Array<LeadStatus | ''> = ['', 'new', 'contacted', 'converted', 'not_interested']

export default function Leads() {
  const [status, setStatus] = useState<LeadStatus | ''>('new')
  const [q, setQ] = useState('')
  const [debounced, setDebounced] = useState('')
  const [page, setPage] = useState(1)
  const { refreshCounts } = useAdmin()

  useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 300)
    return () => clearTimeout(t)
  }, [q])
  useEffect(() => setPage(1), [status, debounced])

  const qs = new URLSearchParams({ page: String(page), page_size: String(PAGE_SIZE) })
  if (status) qs.set('status', status)
  if (debounced) qs.set('q', debounced)
  const { data, error, loading, reload, setData } = useApi<LeadPage>(`/admin/leads?${qs.toString()}`, { cacheable: false })

  const save = async (lead: LeadAdmin, patch: Partial<Pick<LeadAdmin, 'status' | 'admin_note'>>) => {
    try {
      const updated = await api.patch<LeadAdmin>(`/admin/leads/${lead.id}`, patch)
      if (data) setData({ ...data, items: data.items.map((l) => (l.id === updated.id ? updated : l)) })
      if (patch.status) {
        toast.success(`${lead.name}: ${LEAD_STATUS_LABEL[updated.status]}`)
        refreshCounts()
      }
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1

  return (
    <>
      <AdminTitle title="Leads">
        <a href={apiUrl('/admin/leads.csv')} className={buttonClass('outline', 'sm')}>
          <Download className="size-4" aria-hidden /> Export CSV
        </a>
      </AdminTitle>
      <p className="-mt-3 mb-5 text-sm text-muted-foreground">Visitors who shared their number. Call or WhatsApp them, then update the status.</p>

      <label className="relative mb-4 block">
        <span className="sr-only">Search leads</span>
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or phone" className={cn(inputClass, 'h-11 pl-9')} />
      </label>
      <div className="scrollbar-none mb-6 flex gap-2 overflow-x-auto" role="tablist" aria-label="Lead status">
        {TABS.map((s) => (
          <button key={s || 'all'} type="button" role="tab" aria-selected={status === s} onClick={() => setStatus(s)}
            className={cn('shrink-0 rounded-full border px-3 py-1.5 text-sm font-semibold', status === s ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-surface')}>
            {s ? LEAD_STATUS_LABEL[s] : 'All'}
          </button>
        ))}
      </div>

      {loading && !data ? (
        <PageLoader />
      ) : error && !data ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !data || data.items.length === 0 ? (
        <EmptyState title="No leads here yet">New visitors who share their number will appear here.</EmptyState>
      ) : (
        <>
          <p className="mb-3 text-sm text-muted-foreground">{data.total} lead(s)</p>
          <div className="grid gap-3 lg:grid-cols-2">
            {data.items.map((l) => (
              <article key={l.id} className="rounded-lg border border-border bg-surface p-4">
                <header className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{l.name}</p>
                    <p className="font-mono text-sm">{l.phone}</p>
                  </div>
                  <select aria-label={`Status for ${l.name}`} value={l.status} onChange={(e) => void save(l, { status: e.target.value as LeadStatus })}
                    className={cn(inputClass, 'h-9 w-auto text-sm')}>
                    {(Object.keys(LEAD_STATUS_LABEL) as LeadStatus[]).map((s) => (
                      <option key={s} value={s}>{LEAD_STATUS_LABEL[s]}</option>
                    ))}
                  </select>
                </header>
                <p className="mt-2 text-xs text-muted-foreground">
                  {l.visits} visit{l.visits === 1 ? '' : 's'} · first {formatDateTime(l.created_at)} · last {formatDateTime(l.last_seen_at)}
                  {(l.utm_source || l.utm_campaign) && <> · {[l.utm_source, l.utm_campaign].filter(Boolean).join(' / ')}</>}
                  {l.landing_path && <> · {l.landing_path}</>}
                </p>
                <textarea aria-label={`Note for ${l.name}`} defaultValue={l.admin_note} placeholder="Add a note (saves when you click away)"
                  onBlur={(e) => e.target.value !== l.admin_note && void save(l, { admin_note: e.target.value })}
                  className={cn(inputClass, 'mt-3 min-h-16 py-2 text-sm')} maxLength={2000} />
                <footer className="mt-3 flex flex-wrap gap-2">
                  <a href={`tel:+91${l.phone}`} className={buttonClass('outline', 'sm')}><Phone className="size-4" aria-hidden /> Call</a>
                  <a href={l.whatsapp_url} target="_blank" rel="noreferrer" className={buttonClass('whatsapp', 'sm')}><MessageCircle className="size-4" aria-hidden /> WhatsApp</a>
                </footer>
              </article>
            ))}
          </div>
          {pages > 1 && (
            <div className="mt-6 flex items-center justify-center gap-3">
              <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</Button>
              <span className="text-sm">Page {page} of {pages}</span>
              <Button variant="outline" size="sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</Button>
            </div>
          )}
        </>
      )}
    </>
  )
}
