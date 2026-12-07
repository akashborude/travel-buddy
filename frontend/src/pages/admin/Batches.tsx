import { Download, Images, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { SeatMeter } from '@/components/trek/TrekBits'
import { Button } from '@/components/ui/Button'
import { SelectInput, TextArea, TextInput } from '@/components/ui/Field'
import { Badge, EmptyState, ErrorState, PageLoader } from '@/components/ui/Feedback'
import { clearApiCache, useApi } from '@/hooks/useApi'
import { api, apiUrl, errorMessage } from '@/lib/api'
import { cn } from '@/lib/cn'
import { formatDateRange, formatINR } from '@/lib/format'
import type { BatchAdmin, BatchStatus, TrekSummary } from '@/lib/types'
import { AdminTitle } from './AdminLayout'

interface BatchForm {
  trek_id: number
  start_date: string
  end_date: string
  price: number
  total_seats: number
  pickup_points: string
  notes: string
  status: BatchStatus
}

const DEFAULT_PICKUPS = 'Pune - Shivajinagar\nPune - Wakad\nMumbai - Dadar\nThane'

export default function Batches() {
  const [params, setParams] = useSearchParams()
  const trekFilter = params.get('trek') ?? ''
  const when = (params.get('when') ?? 'upcoming') as 'upcoming' | 'past' | 'all'
  const treks = useApi<TrekSummary[]>('/admin/treks?include_archived=false', { cacheable: false })
  const qs = new URLSearchParams({ when })
  if (trekFilter) qs.set('trek_id', trekFilter)
  const { data, error, loading, reload } = useApi<BatchAdmin[]>(`/admin/batches?${qs.toString()}`, { cacheable: false })
  const [editing, setEditing] = useState<BatchAdmin | 'new' | null>(null)

  const setParam = (k: string, v: string) => {
    const next = new URLSearchParams(params)
    if (v) next.set(k, v)
    else next.delete(k)
    setParams(next, { replace: true })
  }

  const remove = async (b: BatchAdmin) => {
    if (!window.confirm(`Delete batch ${formatDateRange(b.start_date, b.end_date)} of ${b.trek.title}?`)) return
    try {
      await api.del(`/admin/batches/${b.id}`)
      clearApiCache()
      toast.success('Batch deleted')
      reload()
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  return (
    <>
      <AdminTitle title="Batches">
        <Button variant="cta" onClick={() => setEditing('new')} disabled={!treks.data || treks.data.length === 0}>
          <Plus className="size-4" aria-hidden /> New batch
        </Button>
      </AdminTitle>

      <div className="mb-6 flex flex-col gap-3 md:flex-row md:items-end">
        <SelectInput label="Trek" value={trekFilter} onChange={(e) => setParam('trek', e.target.value)} wrapperClassName="md:w-80">
          <option value="">All treks</option>
          {(treks.data ?? []).map((t) => (
            <option key={t.id} value={t.id}>
              {t.title}
            </option>
          ))}
        </SelectInput>
        <div className="flex rounded-md border border-border bg-surface p-1">
          {(['upcoming', 'past', 'all'] as const).map((w) => (
            <button key={w} type="button" aria-pressed={when === w} onClick={() => setParam('when', w)} className={cn('rounded px-3 py-1.5 text-sm font-semibold capitalize', when === w ? 'bg-primary text-primary-foreground' : 'text-muted-foreground')}>
              {w}
            </button>
          ))}
        </div>
      </div>

      {editing && treks.data && (
        <BatchEditor
          batch={editing === 'new' ? null : editing}
          treks={treks.data}
          defaultTrekId={Number(trekFilter) || treks.data[0]?.id || 0}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            clearApiCache()
            reload()
          }}
        />
      )}

      {loading && !data ? (
        <PageLoader />
      ) : error && !data ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !data || data.length === 0 ? (
        <EmptyState title="No batches here">
          {treks.data && treks.data.length === 0 ? (
            <Link to="/admin/treks/new" className="underline">
              Create a trek first
            </Link>
          ) : (
            'Create a batch to open bookings.'
          )}
        </EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border bg-surface">
          <table className="w-full min-w-[820px] text-sm">
            <thead className="bg-surface-sunken text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="p-3">Trek / dates</th>
                <th className="p-3">Price</th>
                <th className="p-3">Seats</th>
                <th className="p-3">Booked</th>
                <th className="p-3">Photos</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.map((b) => (
                <tr key={b.id} className="border-t border-border">
                  <td className="p-3">
                    <p className="font-semibold">{b.trek.title}</p>
                    <p className="text-xs text-muted-foreground">{formatDateRange(b.start_date, b.end_date)}</p>
                  </td>
                  <td className="p-3 tabular">{formatINR(b.price)}</td>
                  <td className="p-3">
                    <SeatMeter left={b.seats_left} total={b.total_seats} />
                  </td>
                  <td className="p-3 text-xs">
                    <span className="font-semibold text-success">{b.confirmed_pax} confirmed</span>
                    {b.pending_pax > 0 && <span className="block text-warning">{b.pending_pax} pending</span>}
                  </td>
                  <td className="p-3">
                    <Link to="/admin/photos" className="inline-flex items-center gap-1 text-xs font-semibold underline">
                      <Images className="size-3.5" aria-hidden /> {b.photo_count}
                    </Link>
                  </td>
                  <td className="p-3">
                    <Badge tone={b.status === 'open' ? 'success' : b.status === 'cancelled' ? 'danger' : 'muted'}>{b.is_past ? 'completed' : b.status}</Badge>
                  </td>
                  <td className="p-3">
                    <div className="flex justify-end gap-1">
                      <a href={apiUrl(`/admin/batches/${b.id}/participants.csv`)} className="grid size-9 place-items-center rounded-md border border-border" title="Download participants CSV" aria-label="Download participants CSV">
                        <Download className="size-4" aria-hidden />
                      </a>
                      <button type="button" onClick={() => setEditing(b)} className="grid size-9 place-items-center rounded-md border border-border" aria-label="Edit batch">
                        <Pencil className="size-4" aria-hidden />
                      </button>
                      <button type="button" onClick={() => remove(b)} className="grid size-9 place-items-center rounded-md border border-border text-danger" aria-label="Delete batch">
                        <Trash2 className="size-4" aria-hidden />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}

function BatchEditor({ batch, treks, defaultTrekId, onClose, onSaved }: { batch: BatchAdmin | null; treks: TrekSummary[]; defaultTrekId: number; onClose: () => void; onSaved: () => void }) {
  const trekPrice = treks.find((t) => t.id === defaultTrekId)?.base_price ?? 0
  const [form, setForm] = useState<BatchForm>(() =>
    batch
      ? { trek_id: batch.trek_id, start_date: batch.start_date, end_date: batch.end_date, price: batch.price, total_seats: batch.total_seats, pickup_points: batch.pickup_points.join('\n'), notes: batch.notes, status: batch.status }
      : { trek_id: defaultTrekId, start_date: '', end_date: '', price: trekPrice, total_seats: 40, pickup_points: DEFAULT_PICKUPS, notes: '', status: 'open' },
  )
  const [busy, setBusy] = useState(false)
  const set = <K extends keyof BatchForm>(k: K, v: BatchForm[K]) => setForm((f) => ({ ...f, [k]: v }))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (form.end_date && form.start_date && form.end_date < form.start_date) {
      toast.error('End date cannot be before start date')
      return
    }
    setBusy(true)
    const body = {
      start_date: form.start_date,
      end_date: form.end_date || form.start_date,
      price: form.price,
      total_seats: form.total_seats,
      pickup_points: form.pickup_points.split('\n').map((s) => s.trim()).filter(Boolean),
      notes: form.notes,
      status: form.status,
    }
    try {
      if (batch) await api.patch(`/admin/batches/${batch.id}`, body)
      else await api.post('/admin/batches', { ...body, trek_id: form.trek_id })
      toast.success(batch ? 'Batch updated' : 'Batch created - bookings are open!')
      onSaved()
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="mb-6 grid gap-4 rounded-lg border-2 border-primary bg-surface p-4 md:grid-cols-3">
      <h2 className="font-display text-lg font-bold md:col-span-3">{batch ? `Edit batch · ${batch.trek.title}` : 'New batch'}</h2>
      {!batch && (
        <SelectInput
          label="Trek"
          required
          value={form.trek_id}
          wrapperClassName="md:col-span-3"
          onChange={(e) => {
            const t = treks.find((x) => x.id === Number(e.target.value))
            setForm((f) => ({ ...f, trek_id: Number(e.target.value), price: t?.base_price ?? f.price }))
          }}
        >
          {treks.map((t) => (
            <option key={t.id} value={t.id}>
              {t.title}
            </option>
          ))}
        </SelectInput>
      )}
      <TextInput label="Start date" type="date" required value={form.start_date} onChange={(e) => setForm((f) => ({ ...f, start_date: e.target.value, end_date: f.end_date && f.end_date >= e.target.value ? f.end_date : e.target.value }))} />
      <TextInput label="End date" type="date" required min={form.start_date} value={form.end_date} onChange={(e) => set('end_date', e.target.value)} />
      <SelectInput label="Status" value={form.status} onChange={(e) => set('status', e.target.value as BatchStatus)}>
        <option value="open">Open for booking</option>
        <option value="closed">Closed (hidden)</option>
        <option value="cancelled">Cancelled</option>
      </SelectInput>
      <TextInput label="Price per person (₹)" type="number" min={0} required value={form.price} onChange={(e) => set('price', Number(e.target.value) || 0)} />
      <TextInput label="Total seats" type="number" min={1} required value={form.total_seats} onChange={(e) => set('total_seats', Number(e.target.value) || 1)} />
      <div className="hidden md:block" />
      <TextArea label="Pickup points (one per line)" value={form.pickup_points} onChange={(e) => set('pickup_points', e.target.value)} />
      <TextArea label="Notes (shown to customers)" wrapperClassName="md:col-span-2" value={form.notes} onChange={(e) => set('notes', e.target.value)} />
      <div className="flex gap-2 md:col-span-3">
        <Button type="submit" variant="cta" loading={busy}>
          {batch ? 'Save batch' : 'Create batch'}
        </Button>
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
      </div>
    </form>
  )
}
