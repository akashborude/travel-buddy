import { Copy, Smartphone, Upload } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/Button'
import { TextInput } from '@/components/ui/Field'
import { api, errorMessage } from '@/lib/api'
import { formatINR } from '@/lib/format'
import type { Booking } from '@/lib/types'
import { Countdown } from './Countdown'

const isMobile = () => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)

export function UpiPayCard({ booking, onSubmitted, onExpire }: { booking: Booking; onSubmitted: (b: Booking) => void; onExpire?: () => void }) {
  const [utr, setUtr] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const expired = booking.status === 'EXPIRED'

  const copy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text)
      toast.success(`${label} copied`)
    } catch {
      toast.error('Copy failed - please select and copy manually')
    }
  }

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const clean = utr.replace(/\s/g, '')
    if (!/^\d{12}$/.test(clean)) {
      setError('UTR is the 12-digit number in your UPI app payment details')
      return
    }
    if (file && file.size > 4 * 1024 * 1024) {
      setError('Screenshot must be under 4 MB')
      return
    }
    setError('')
    setBusy(true)
    const form = new FormData()
    form.append('utr', clean)
    if (file) form.append('proof', file)
    try {
      const updated = await api.post<Booking>(`/orders/${booking.public_token}/payment`, form)
      toast.success('Payment details received! We are verifying it.')
      onSubmitted(updated)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-5">
      {!expired && <Countdown target={booking.hold_expires_at} onExpire={onExpire} />}
      {expired && (
        <p className="rounded-md bg-surface-sunken p-3 text-sm">
          Your seat hold has expired. <b>Already paid?</b> Enter the UTR below and we'll sort it out. Otherwise, please book again.
        </p>
      )}

      <ol className="grid gap-2 text-sm sm:grid-cols-3">
        {['Scan the QR with any UPI app', `Pay exactly ${formatINR(booking.amount)}`, 'Enter the 12-digit UTR below'].map((s, i) => (
          <li key={s} className="flex items-center gap-2">
            <span className="grid size-6 shrink-0 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground">{i + 1}</span>
            {s}
          </li>
        ))}
      </ol>

      {!expired && (
        <div className="flex flex-col items-center gap-3">
          {/* Always on white so every UPI app can scan it, in light and dark mode */}
          <div className="rounded-lg bg-white p-4 shadow-paper">
            <QRCodeSVG value={booking.upi_uri} size={224} level="M" marginSize={1} title={`UPI QR for ${formatINR(booking.amount)}`} />
          </div>
          <p className="font-display text-3xl font-bold tabular">{formatINR(booking.amount)}</p>
          <button type="button" onClick={() => copy(booking.upi_id, 'UPI ID')} className="inline-flex items-center gap-2 rounded-md border border-border bg-surface-raised px-3 py-1.5 font-mono text-sm">
            {booking.upi_id} <Copy className="size-4" aria-hidden />
          </button>
          {isMobile() && (
            <a href={booking.upi_uri} className="inline-flex h-11 items-center gap-2 rounded-md bg-primary px-5 font-semibold text-primary-foreground">
              <Smartphone className="size-4" aria-hidden /> Open in UPI app
            </a>
          )}
          <p className="text-xs text-muted-foreground">
            Payee: {booking.payee_name} · Note: <span className="font-mono">TravelBuddy {booking.code}</span>
          </p>
        </div>
      )}

      <form onSubmit={submit} className="space-y-3 border-t border-dashed border-border pt-5" noValidate>
        <TextInput
          label="12-digit UTR / UPI reference number"
          required
          inputMode="numeric"
          autoComplete="off"
          maxLength={14}
          placeholder="e.g. 412345678901"
          className="font-mono tracking-wider"
          value={utr}
          onChange={(e) => setUtr(e.target.value.replace(/[^\d\s]/g, ''))}
          error={error}
          hint="Find it in your UPI app under payment details / transaction ID"
        />
        <label className="flex cursor-pointer items-center gap-2 rounded-md border border-dashed border-border px-3 py-3 text-sm hover:bg-surface-sunken">
          <Upload className="size-4" aria-hidden />
          <span className="truncate">{file ? file.name : 'Upload payment screenshot (optional)'}</span>
          <input type="file" accept="image/*" className="sr-only" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
        </label>
        <Button type="submit" variant="cta" size="lg" className="w-full" loading={busy}>
          I have made the payment
        </Button>
      </form>
    </div>
  )
}
