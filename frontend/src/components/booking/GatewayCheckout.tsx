import { ExternalLink } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { useEffect } from 'react'
import { buttonClass } from '@/components/ui/Button'
import { api } from '@/lib/api'
import { formatINR } from '@/lib/format'
import type { Booking, PaymentStatusResponse } from '@/lib/types'
import { Countdown } from './Countdown'

export const GATEWAY_POLL_MS = 5000

/**
 * YouPI-PG checkout (PAYMENT_PROVIDER=youpi). Shown instead of UpiPayCard when booking.checkout is set.
 * MERGE NOTE: if YouPI's docs require its JS widget, mount it here instead of the QR/link.
 * Polls OUR backend (never the gateway) so a missed webhook is reconciled server-side.
 */
export function GatewayCheckout({ booking, onStatusChange }: { booking: Booking; onStatusChange: () => void }) {
  const checkout = booking.checkout
  useEffect(() => {
    if (booking.status !== 'PENDING_PAYMENT') return
    let stopped = false
    let id: number
    const poll = async () => {
      try {
        const r = await api.get<PaymentStatusResponse>(`/orders/${booking.public_token}/payment-status`)
        if (!stopped && (r.status !== booking.status || !r.checkout)) { onStatusChange(); return }
      } catch {
        /* keep polling */
      }
      if (!stopped) id = window.setTimeout(poll, GATEWAY_POLL_MS)
    }
    id = window.setTimeout(poll, GATEWAY_POLL_MS)
    return () => { stopped = true; window.clearTimeout(id) }
  }, [booking.public_token, booking.status, onStatusChange])

  if (!checkout) return null
  return (
    <div className="space-y-4 text-center">
      <Countdown target={booking.hold_expires_at} onExpire={onStatusChange} />
      {checkout.qr_payload && (
        <div className="mx-auto w-fit rounded-lg bg-white p-4 shadow-paper">
          <QRCodeSVG value={checkout.qr_payload} size={224} level="M" marginSize={1} title={`Pay ${formatINR(booking.amount)}`} />
        </div>
      )}
      <p className="font-display text-3xl font-bold tabular">{formatINR(booking.amount)}</p>
      {checkout.checkout_url && (
        <a href={checkout.checkout_url} target="_blank" rel="noreferrer" className={buttonClass('cta', 'lg', 'w-full')}>
          Pay securely <ExternalLink className="size-4" aria-hidden />
        </a>
      )}
      <p className="text-xs text-muted-foreground">This page updates automatically once your payment is received.</p>
    </div>
  )
}
