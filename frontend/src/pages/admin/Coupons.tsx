import { Pencil, Plus, Sparkles, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/Button'
import { SelectInput, TextInput } from '@/components/ui/Field'
import { Badge, EmptyState, ErrorState, PageLoader } from '@/components/ui/Feedback'
import { clearApiCache, useApi } from '@/hooks/useApi'
import { api, errorMessage } from '@/lib/api'
import { formatINR } from '@/lib/format'
import type { CouponAdmin, CouponInput, TrekSummary } from '@/lib/types'
import { AdminTitle } from './AdminLayout'

const EMPTY: CouponInput = {
  code: '', description: '', discount_value: 5, min_pax: 2, max_pax: 2, trek_id: null,
  valid_from: null, valid_until: null, is_active: true, max_uses: null, max_discount_amount: null,
}

export function paxRule(c: Pick<CouponAdmin, 'min_pax' | 'max_pax'>) {
  if (c.max_pax === null) return `${c.min_pax}+ people`
  if (c.min_pax === c.max_pax) return `${c.min_pax} ${c.min_pax === 1 ? 'person' : 'people'}`
  return `${c.min_pax}–${c.max_pax} people`
}

const numOrNull = (v: string) => (v.trim() === '' ? null : Math.max(0, Number(v)) || null)

export default function Coupons() {
  const [params, setParams] = useSearchParams()
  const trekFilter = params.get('trek') ?? ''
  const treks = useApi<TrekSummary[]>('/admin/treks?include_archived=false')
  const qs = trekFilter ? `?trek_id=${trekFilter}` : ''
  const { data, error, loading, reload } = useApi<CouponAdmin[]>(`/admin/coupons${qs}`, { cacheable: false })
  const [editing, setEditing] = useState<CouponAdmin | 'new' | null>(null)

  const refresh = () => {
    clearApiCache()
    reload()
  }

  const toggle = async (c: CouponAdmin) => {
    try {
      await api.patch(`/admin/coupons/${c.id}`, { is_active: !c.is_active })
      refresh()
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }
  const remove = async (c: CouponAdmin) => {
    if (!window.confirm(`Disable ${c.code}? It will remain in booking history.`)) return
    try {
      await api.del(`/admin/coupons/${c.id}`)
      toast.success(`${c.code} disabled`)
      refresh()
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }
  const addDefaults = async () => {
    if (!trekFilter) return
    try {
      await api.post(`/admin/treks/${trekFilter}/default-coupons`)
      toast.success('Default group codes added to this trek')
      refresh()
    } catch (err) {
      toast.error(errorMessage(err))
    }
  }

  return (
    <>
      <AdminTitle title="Coupons">
        {trekFilter && (
          <Button variant="outline" onClick={() => void addDefaults()}>
            <Sparkles className="size-4" aria-hidden /> Add default group codes to this trek
          </Button>
        )}
        <Button variant="cta" onClick={() => setEditing('new')}>
          <Plus className="size-4" aria-hidden /> New coupon
        </Button>
      </AdminTitle>
      <p className="-mt-3 mb-5 text-sm text-muted-foreground">
        Group discounts customers enter at checkout. "All treks" codes apply everywhere; a trek-specific code with the same name overrides it for that trek.
      </p>

      <SelectInput label="Trek" value={trekFilter} wrapperClassName="mb-6 md:w-80"
        onChange={(e) => {
          const next = new URLSearchParams(params)
          if (e.target.value) next.set('trek', e.target.value)
          else next.delete('trek')
          setParams(next, { replace: true })
        }}>
        <option value="">All coupons</option>
        {(treks.data ?? []).map((t) => (
          <option key={t.id} value={t.id}>{t.title}</option>
        ))}
      </SelectInput>

      {editing && (
        <CouponEditor coupon={editing === 'new' ? null : editing} treks={treks.data ?? []} defaultTrekId={trekFilter ? Number(trekFilter) : null}
          onClose={() => setEditing(null)} onSaved={() => { setEditing(null); refresh() }} />
      )}

      {loading && !data ? (
        <PageLoader />
      ) : error && !data ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !data || data.length === 0 ? (
        <EmptyState title="No coupons yet">Create one, or run <code>python -m scripts.seed_coupons</code>.</EmptyState>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-border bg-surface">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="bg-surface-sunken text-left text-xs uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="p-3">Code</th><th className="p-3">Applies to</th><th className="p-3">Group size</th>
                <th className="p-3">Discount</th><th className="p-3">Validity</th><th className="p-3">Uses</th>
                <th className="p-3">Active</th><th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {data.map((c) => (
                <tr key={c.id} className="border-t border-border">
                  <td className="p-3"><span className="font-mono font-bold">{c.code}</span>{c.description && <span className="block text-xs text-muted-foreground">{c.description}</span>}</td>
                  <td className="p-3">{c.trek_id ? c.trek_title : <Badge>All treks</Badge>}</td>
                  <td className="p-3">{paxRule(c)}</td>
                  <td className="p-3">{c.discount_value}%{c.max_discount_amount ? <span className="block text-xs text-muted-foreground">max {formatINR(c.max_discount_amount)}</span> : null}</td>
                  <td className="p-3 text-xs">{c.valid_from || c.valid_until ? `${c.valid_from ?? '…'} → ${c.valid_until ?? '…'}` : 'Always'}</td>
                  <td className="p-3 tabular">{c.uses}{c.max_uses ? ` / ${c.max_uses}` : ''}</td>
                  <td className="p-3">
                    <label className="inline-flex cursor-pointer items-center gap-2">
                      <input type="checkbox" className="size-4 accent-[var(--primary)]" checked={c.is_active} onChange={() => void toggle(c)} aria-label={`${c.code} active`} />
                      <span className="text-xs">{c.is_active ? 'On' : 'Off'}</span>
                    </label>
                  </td>
                  <td className="p-3">
                    <div className="flex justify-end gap-1">
                      <button type="button" onClick={() => setEditing(c)} className="grid size-9 place-items-center rounded-md border border-border" aria-label={`Edit ${c.code}`}><Pencil className="size-4" aria-hidden /></button>
                      <button type="button" onClick={() => void remove(c)} className="grid size-9 place-items-center rounded-md border border-border text-danger" aria-label={`Delete ${c.code}`}><Trash2 className="size-4" aria-hidden /></button>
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

function CouponEditor({ coupon, treks, defaultTrekId, onClose, onSaved }: {
  coupon: CouponAdmin | null; treks: TrekSummary[]; defaultTrekId: number | null; onClose: () => void; onSaved: () => void
}) {
  const [form, setForm] = useState<CouponInput>(() => (coupon ? {
    code: coupon.code, description: coupon.description, discount_value: coupon.discount_value, min_pax: coupon.min_pax,
    max_pax: coupon.max_pax, trek_id: coupon.trek_id, valid_from: coupon.valid_from, valid_until: coupon.valid_until,
    is_active: coupon.is_active, max_uses: coupon.max_uses, max_discount_amount: coupon.max_discount_amount,
  } : { ...EMPTY, trek_id: defaultTrekId }))
  const [busy, setBusy] = useState(false)
  const set = <K extends keyof CouponInput>(k: K, v: CouponInput[K]) => setForm((f) => ({ ...f, [k]: v }))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (form.max_pax !== null && form.max_pax < form.min_pax) return void toast.error('Max people cannot be less than min people')
    setBusy(true)
    try {
      if (coupon) {
        const { code: _c, trek_id: _t, ...patch } = form
        await api.patch(`/admin/coupons/${coupon.id}`, patch)
      } else {
        await api.post('/admin/coupons', form)
      }
      toast.success(coupon ? 'Coupon updated' : 'Coupon created')
      onSaved()
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} className="mb-6 grid gap-4 rounded-lg border-2 border-primary bg-surface p-4 md:grid-cols-3">
      <h2 className="font-display text-lg font-bold md:col-span-3">{coupon ? `Edit ${coupon.code}` : 'New coupon'}</h2>
      <TextInput label="Code" required disabled={Boolean(coupon)} value={form.code} hint="3–20 letters/digits, e.g. DUODUO"
        onChange={(e) => set('code', e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20))} />
      <SelectInput label="Applies to" disabled={Boolean(coupon)} value={form.trek_id ?? ''} onChange={(e) => set('trek_id', e.target.value ? Number(e.target.value) : null)}>
        <option value="">All treks</option>
        {treks.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
      </SelectInput>
      <TextInput label="Discount (%)" type="number" min={1} max={90} required value={form.discount_value} onChange={(e) => set('discount_value', Number(e.target.value) || 1)} />
      <TextInput label="Min people" type="number" min={1} max={100} required value={form.min_pax} onChange={(e) => set('min_pax', Number(e.target.value) || 1)} />
      <TextInput label="Max people" type="number" min={1} max={100} value={form.max_pax ?? ''} hint="Leave empty for no limit (e.g. 5+)" onChange={(e) => set('max_pax', numOrNull(e.target.value))} />
      <TextInput label="Description" value={form.description} maxLength={255} onChange={(e) => set('description', e.target.value)} />
      <TextInput label="Valid from" type="date" value={form.valid_from ?? ''} onChange={(e) => set('valid_from', e.target.value || null)} />
      <TextInput label="Valid until" type="date" value={form.valid_until ?? ''} min={form.valid_from ?? undefined} onChange={(e) => set('valid_until', e.target.value || null)} />
      <TextInput label="Max uses" type="number" min={1} value={form.max_uses ?? ''} hint="Empty = unlimited" onChange={(e) => set('max_uses', numOrNull(e.target.value))} />
      <TextInput label="Max discount per trek (₹)" type="number" min={1} value={form.max_discount_amount ?? ''} hint="Empty = no cap" onChange={(e) => set('max_discount_amount', numOrNull(e.target.value))} />
      <label className="flex items-center gap-2 self-end pb-3 text-sm font-semibold">
        <input type="checkbox" className="size-4 accent-[var(--primary)]" checked={form.is_active} onChange={(e) => set('is_active', e.target.checked)} /> Active
      </label>
      <div className="flex gap-2 md:col-span-3">
        <Button type="submit" variant="cta" loading={busy}>{coupon ? 'Save coupon' : 'Create coupon'}</Button>
        <Button variant="ghost" onClick={onClose}>Cancel</Button>
      </div>
    </form>
  )
}
