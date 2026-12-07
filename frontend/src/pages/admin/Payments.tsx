import { RefreshCw } from 'lucide-react'
import { useEffect } from 'react'
import { Button } from '@/components/ui/Button'
import { EmptyState, ErrorState, PageLoader } from '@/components/ui/Feedback'
import { useApi } from '@/hooks/useApi'
import type { OrderAdmin, OrderPage } from '@/lib/types'
import { AdminTitle, useAdmin } from './AdminLayout'
import { OrderCard } from './OrderCard'

export default function Payments() {
  const { data, error, loading, reload, setData } = useApi<OrderPage>('/admin/orders?status=PAYMENT_SUBMITTED&page_size=100', { cacheable: false })
  const { refreshCounts } = useAdmin()

  useEffect(() => {
    const id = window.setInterval(reload, 30000)
    return () => window.clearInterval(id)
  }, [reload])

  const onChange = (o: OrderAdmin) => {
    if (!data) return
    setData({ ...data, items: data.items.filter((x) => x.id !== o.id || o.status === 'PAYMENT_SUBMITTED'), total: data.total - 1 })
    refreshCounts()
  }

  return (
    <>
      <AdminTitle title="Payments to verify">
        <Button variant="outline" size="sm" onClick={reload}>
          <RefreshCw className="size-4" aria-hidden /> Refresh
        </Button>
      </AdminTitle>
      <p className="-mt-3 mb-6 text-sm text-muted-foreground">Match each UTR and amount in your bank/UPI app, then confirm. The customer gets an email instantly; tap WhatsApp to send the message.</p>
      {loading && !data ? (
        <PageLoader />
      ) : error && !data ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !data || data.items.length === 0 ? (
        <EmptyState title="All caught up! ☕">No payments waiting for verification.</EmptyState>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {data.items.map((o) => (
            <OrderCard key={o.id} order={o} onChange={onChange} />
          ))}
        </div>
      )}
    </>
  )
}
