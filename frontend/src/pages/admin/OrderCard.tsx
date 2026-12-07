import { OrderTotals } from '@/components/booking/OrderTotals'
import { Check, Copy, ExternalLink, MessageCircle, X } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button, buttonClass } from '@/components/ui/Button'
import { StatusBadge } from '@/components/ui/Feedback'
import { api, errorMessage } from '@/lib/api'
import { formatDateRange, formatDateTime, formatINR } from '@/lib/format'
import type { OrderAdmin } from '@/lib/types'

export function OrderCard({ order, onChange }: { order: OrderAdmin; onChange: (o: OrderAdmin) => void }) {
  const [busy, setBusy] = useState<'' | 'confirm' | 'reject' | 'cancel'>('')
  const latest = order.payments[order.payments.length - 1]

  const act = async (action: 'confirm' | 'reject' | 'cancel') => {
    let reason = ''
    if (action !== 'confirm') {
      const input = window.prompt(action === 'reject' ? 'Reason (sent to the customer):' : 'Cancellation note (internal):', '')
      if (input === null) return
      reason = input
    } else if (!window.confirm(`Confirm ${order.code} for ${formatINR(order.amount)}? Make sure the UTR is in your bank app.`)) {
      return
    }
    setBusy(action)
    try {
      const updated = await api.post<OrderAdmin>(`/admin/orders/${order.id}/${action}`, action === 'confirm' ? undefined : { reason })
      onChange(updated)
      toast.success(`${order.code} ${action === 'confirm' ? 'confirmed - email sent' : action === 'reject' ? 'rejected' : 'cancelled'}`, {
        action: action === 'confirm' ? { label: 'WhatsApp', onClick: () => window.open(updated.whatsapp_url, '_blank', 'noopener') } : undefined,
      })
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusy('')
    }
  }

  const copy = (text: string) => {
    void navigator.clipboard.writeText(text).then(() => toast.success('Copied'))
  }

  return (
    <article className="rounded-lg border border-border bg-surface p-4">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-mono text-sm font-bold">{order.code}</p>
          <p className="font-semibold">{order.customer_name}</p>
          <p className="text-sm text-muted-foreground">
            <a href={`tel:+91${order.customer_phone}`} className="underline">
              {order.customer_phone}
            </a>{' '}
            · {order.customer_email}
          </p>
        </div>
        <div className="text-right">
          <StatusBadge status={order.status} />
          <p className="mt-1 font-display text-2xl font-bold tabular">{formatINR(order.amount)}</p>
          <p className="text-xs text-muted-foreground">{formatDateTime(order.created_at)}</p>
        </div>
      </header>

      <ul className="mt-3 space-y-1 text-sm">
        {order.items.map((i) => (
          <li key={i.batch_id}>
            <b>{i.trek_title}</b> · {formatDateRange(i.start_date, i.end_date)} · {i.pax} pax{i.pickup_point ? ` · ${i.pickup_point}` : ''}
            <span className="block text-xs text-muted-foreground">{i.participants.map((p) => `${p.name} (${p.age})`).join(', ')}</span>
          </li>
        ))}
      </ul>

      <OrderTotals subtotal={order.subtotal} discount={order.discount_amount} total={order.amount} code={order.coupon_code} />

      {latest && (
        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-md bg-surface-sunken p-3 text-sm">
          {latest.provider_ref && <span>Gateway: {latest.provider_ref} ({latest.provider_status})</span>}
          <span>
            UTR: <span className="font-mono font-bold">{latest.utr}</span>
          </span>
          <button type="button" onClick={() => copy(latest.utr)} className="inline-flex items-center gap-1 text-xs font-semibold underline">
            <Copy className="size-3" aria-hidden /> Copy
          </button>
          {latest.proof_url && (
            <a href={latest.proof_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold underline">
              <ExternalLink className="size-3" aria-hidden /> Screenshot
            </a>
          )}
          <span className="ml-auto text-xs text-muted-foreground">{latest.status}</span>
        </div>
      )}

      {(order.admin_note || order.notes) && (
        <div className="mt-3 space-y-1 text-sm">
          {order.notes && (
            <p>
              <b>Customer note:</b> {order.notes}
            </p>
          )}
          {order.admin_note && (
            <p className="whitespace-pre-line text-warning">
              <b>Admin note:</b> {order.admin_note}
            </p>
          )}
        </div>
      )}
      <p className="mt-2 text-xs text-muted-foreground">
        Emergency: {order.emergency_contact_name} · {order.emergency_contact_phone}
      </p>

      <footer className="mt-4 flex flex-wrap gap-2">
        {['PAYMENT_SUBMITTED', 'PENDING_PAYMENT', 'EXPIRED'].includes(order.status) && (
          <Button size="sm" variant="success" onClick={() => act('confirm')} loading={busy === 'confirm'}>
            <Check className="size-4" aria-hidden /> Confirm
          </Button>
        )}
        {['PAYMENT_SUBMITTED', 'PENDING_PAYMENT'].includes(order.status) && (
          <Button size="sm" variant="danger" onClick={() => act('reject')} loading={busy === 'reject'}>
            <X className="size-4" aria-hidden /> Reject
          </Button>
        )}
        <a href={order.whatsapp_url} target="_blank" rel="noreferrer" className={buttonClass('whatsapp', 'sm')}>
          <MessageCircle className="size-4" aria-hidden /> WhatsApp
        </a>
        <a href={order.public_url} target="_blank" rel="noreferrer" className={buttonClass('outline', 'sm')}>
          Ticket
        </a>
        {order.status !== 'CANCELLED' && (
          <Button size="sm" variant="ghost" onClick={() => act('cancel')} loading={busy === 'cancel'} className="ml-auto">
            Cancel booking
          </Button>
        )}
      </footer>
    </article>
  )
}
