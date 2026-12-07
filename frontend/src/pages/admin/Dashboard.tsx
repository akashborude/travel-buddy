import { CalendarDays, Images, IndianRupee, Mountain, Users, Wallet } from 'lucide-react'
import { Link } from 'react-router'
import { ErrorState, PageLoader } from '@/components/ui/Feedback'
import { useApi } from '@/hooks/useApi'
import { formatINR } from '@/lib/format'
import type { Dashboard as D, GatewayStatus } from '@/lib/types'
import { AdminTitle } from './AdminLayout'

export default function Dashboard() {
  const { data, error, loading, reload } = useApi<D>('/admin/dashboard', { cacheable: false })
  const { data: gateway } = useApi<GatewayStatus>('/admin/payments/gateway', { cacheable: false })
  if (loading && !data) return <PageLoader />
  if (error || !data) return <ErrorState message={error ?? 'Could not load'} onRetry={reload} />

  const cards = [
    { label: 'New leads', value: data.leads_new, icon: Users, to: '/admin/leads', highlight: data.leads_new > 0 },
    { label: 'Payments to verify', value: data.pending_verification, icon: Wallet, to: '/admin/payments', highlight: data.pending_verification > 0 },
    { label: 'Awaiting payment (seat holds)', value: data.pending_payment, icon: Wallet, to: '/admin/orders?status=PENDING_PAYMENT', highlight: false },
    { label: 'Upcoming batches', value: data.upcoming_batches, icon: CalendarDays, to: '/admin/batches', highlight: false },
    { label: 'Active treks', value: data.treks, icon: Mountain, to: '/admin/treks', highlight: false },
    { label: 'Confirmed this month', value: data.confirmed_this_month, icon: Users, to: '/admin/orders?status=CONFIRMED', highlight: false },
    { label: 'Travellers this month', value: data.travellers_this_month, icon: Users, to: '/admin/orders?status=CONFIRMED', highlight: false },
    { label: 'Revenue this month', value: formatINR(data.revenue_this_month), icon: IndianRupee, to: '/admin/orders?status=CONFIRMED', highlight: false },
    { label: 'Photos in library', value: data.photos, icon: Images, to: '/admin/photos', highlight: data.photos === 0 },
  ]

  return (
    <>
      <AdminTitle title="Dashboard" />
      {gateway && <div className="mb-4 rounded-md border border-border p-3 text-sm">
        Payment provider: <b>{gateway.provider}</b>
        {gateway.last_webhook_at && <p>Last webhook: {new Date(gateway.last_webhook_at).toLocaleString()}</p>}
        {gateway.warning && <p className="mt-2 text-warning">{gateway.warning}</p>}
      </div>}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map((c) => (
          <Link key={c.label} to={c.to} className={`rounded-lg border bg-surface p-4 transition hover:border-primary ${c.highlight ? 'border-warning ring-2 ring-warning/30' : 'border-border'}`}>
            <c.icon className="size-5 text-heading" aria-hidden />
            <p className="mt-3 font-display text-3xl font-bold tabular">{c.value}</p>
            <p className="text-sm text-muted-foreground">{c.label}</p>
          </Link>
        ))}
      </div>
    </>
  )
}
