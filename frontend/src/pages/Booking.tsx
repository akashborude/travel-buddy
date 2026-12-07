import { GatewayCheckout } from '@/components/booking/GatewayCheckout'
import { OrderTotals } from '@/components/booking/OrderTotals'
import { CircleCheck, CircleX, Clock, Copy, MessageCircle, Ticket } from 'lucide-react'
import { useCallback, useEffect, useRef } from 'react'
import { Link, useParams } from 'react-router'
import { toast } from 'sonner'
import { UpiPayCard } from '@/components/booking/UpiPayCard'
import { ScriptHeading, Stamp, TicketStub } from '@/components/journal/Journal'
import { Seo } from '@/components/seo/Seo'
import { buttonClass } from '@/components/ui/Button'
import { ErrorState, PageLoader, StatusBadge } from '@/components/ui/Feedback'
import { useApi } from '@/hooks/useApi'
import { cn } from '@/lib/cn'
import { formatDateRange, formatDateTime, formatINR } from '@/lib/format'
import type { Booking as BookingT } from '@/lib/types'
import { useConfig, whatsappLink } from '@/store/config'

const STEPS = ['Payment submitted', 'Verifying', 'Confirmed']

async function celebrate() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const { default: confetti } = await import('canvas-confetti')
  void confetti({ particleCount: 70, spread: 75, origin: { y: 0.35 }, colors: ['#2E6B4F', '#F5B700', '#8FBF9F', '#E4572E'] })
}

export default function Booking() {
  const { token = '' } = useParams()
  const { data, error, loading, reload, setData } = useApi<BookingT>(`/orders/${encodeURIComponent(token)}`, { cacheable: false })
  const config = useConfig()
  const celebrated = useRef(false)

  // While the admin verifies, check every 20s so the stamp appears without a refresh.
  useEffect(() => {
    if (data?.status !== 'PAYMENT_SUBMITTED') return
    const id = window.setInterval(reload, 20000)
    return () => window.clearInterval(id)
  }, [data?.status, reload])

  useEffect(() => {
    if (data?.status === 'CONFIRMED' && !celebrated.current) {
      celebrated.current = true
      void celebrate()
    }
  }, [data?.status])

  const onExpire = useCallback(() => reload(), [reload])

  if (loading && !data) return <><Seo title="My Booking | TravelBuddy" description="View your private TravelBuddy trek booking and ticket details." noIndex /><PageLoader label="Finding your ticket..." /></>
  if (error && !data)
    return (
      <div className="px-4 py-16">
        <Seo title="My Booking | TravelBuddy" description="View your private TravelBuddy trek booking and ticket details." noIndex />
        <ErrorState message={error} onRetry={reload} />
      </div>
    )
  if (!data) return null

  const b = data
  const stepIndex = b.status === 'CONFIRMED' ? 2 : b.status === 'PAYMENT_SUBMITTED' ? 1 : -1
  const share = () => {
    void navigator.clipboard
      .writeText(window.location.href)
      .then(() => toast.success('Booking link copied'))
      .catch(() => toast.error('Could not copy link'))
  }
  const title = b.status === 'CONFIRMED' ? 'Adventure Confirmed!' : b.status === 'PAYMENT_SUBMITTED' ? 'Booking Submitted!' : b.status === 'PENDING_PAYMENT' ? 'Complete Payment' : 'Your Booking'

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <Seo title={`${title} | TravelBuddy`} description="View your private TravelBuddy trek booking and ticket details." noIndex />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ScriptHeading as="h1" className="text-4xl">
          {title}
        </ScriptHeading>
        <StatusBadge status={b.status} />
      </div>

      {stepIndex >= 0 && (
        <ol className="mt-6 grid grid-cols-3 gap-2" aria-label="Booking progress">
          {STEPS.map((label, i) => (
            <li key={label} className="flex flex-col items-center gap-1 text-center">
              <span className={cn('grid size-8 place-items-center rounded-full border-2', i <= stepIndex ? 'border-success bg-success text-white' : 'border-border text-muted-foreground')}>
                {i <= stepIndex ? <CircleCheck className="size-4" aria-hidden /> : <Clock className="size-4" aria-hidden />}
              </span>
              <span className={cn('text-xs font-semibold', i <= stepIndex ? 'text-success' : 'text-muted-foreground')}>{label}</span>
            </li>
          ))}
        </ol>
      )}

      <TicketStub
        className="relative mt-6"
        header={
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-2 font-bold">
              <Ticket className="size-4" aria-hidden /> Booking <span className="font-mono">{b.code}</span>
            </p>
            <button type="button" onClick={share} className="inline-flex items-center gap-1 text-xs font-semibold underline">
              <Copy className="size-3" aria-hidden /> Copy link
            </button>
          </div>
        }
      >
        {b.status === 'CONFIRMED' && <Stamp className="pointer-events-none absolute -right-2 top-14 size-36 animate-stamp sm:right-6 sm:size-44" />}

        {(b.status === 'PENDING_PAYMENT' || b.status === 'EXPIRED') && (
          <div className="mb-6">
            {b.checkout && b.status === 'PENDING_PAYMENT' ? (
              <>
                <GatewayCheckout booking={b} onStatusChange={reload} />
                <details className="mt-4"><summary className="cursor-pointer text-sm underline">Already paid or having trouble? Submit UTR manually</summary>
                  <UpiPayCard booking={b} onSubmitted={setData} onExpire={onExpire} />
                </details>
              </>
            ) : <UpiPayCard booking={b} onSubmitted={setData} onExpire={onExpire} />}
          </div>
        )}

        {b.status === 'PAYMENT_SUBMITTED' && (
          <p className="mb-5 rounded-md bg-info/10 p-3 text-sm text-info">
            Thanks! We received UTR <span className="font-mono font-bold">{b.utr}</span>. Our trek leader is checking it ☕ — you'll get a confirmation on email and WhatsApp shortly.
          </p>
        )}
        {b.status === 'REJECTED' && (
          <p className="mb-5 flex gap-2 rounded-md bg-danger/10 p-3 text-sm text-danger">
            <CircleX className="size-4 shrink-0" aria-hidden /> We couldn't verify this payment. Please WhatsApp us your payment screenshot and we'll fix it.
          </p>
        )}

        <OrderTotals subtotal={b.subtotal} discount={b.discount_amount} total={b.amount} code={b.coupon_code} />
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted-foreground">Booked by</dt>
            <dd className="font-semibold">{b.customer_name}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Phone / Email</dt>
            <dd className="font-semibold">
              {b.customer_phone_masked} · {b.customer_email}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Booked on</dt>
            <dd className="font-semibold">{formatDateTime(b.created_at)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Amount</dt>
            <dd className="font-display text-xl font-bold tabular">{formatINR(b.amount)}</dd>
          </div>
        </dl>

        <div className="mt-6 space-y-4">
          {b.items.map((item) => (
            <div key={item.batch_id} className="rounded-md border border-dashed border-border p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <Link to={`/treks/${item.trek_slug}`} className="font-display text-lg font-bold underline-offset-2 hover:underline">
                  {item.trek_title}
                </Link>
                <span className="text-sm font-semibold">{formatDateRange(item.start_date, item.end_date)}</span>
              </div>
              {item.pickup_point && <p className="text-sm text-muted-foreground">Pickup: {item.pickup_point}</p>}
              <ul className="mt-2 flex flex-wrap gap-2">
                {item.participants.map((p, i) => (
                  <li key={i} className="rounded-sm bg-surface-sunken px-2 py-1 text-xs font-semibold">
                    {p.name} · {p.age}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </TicketStub>

      <div className="mt-6 flex flex-wrap gap-3">
        <a className={buttonClass('whatsapp', 'md')} href={whatsappLink(config.business_phone, `Hi TravelBuddy! My booking code is ${b.code}.`)} target="_blank" rel="noreferrer">
          <MessageCircle className="size-4" aria-hidden /> WhatsApp us
        </a>
        <Link to="/treks" className={buttonClass('outline', 'md')}>
          Explore more treks
        </Link>
      </div>
      <p className="mt-6 font-script text-xl text-muted-foreground">Bookmark this page - it's your ticket. See you in the hills! ⛰️</p>
    </div>
  )
}
