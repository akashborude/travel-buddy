import { Search } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { ScriptHeading, TicketStub } from '@/components/journal/Journal'
import { Seo } from '@/components/seo/Seo'
import { Button } from '@/components/ui/Button'
import { TextInput } from '@/components/ui/Field'
import { api, errorMessage } from '@/lib/api'
import { formatDate } from '@/lib/format'

interface LookupResult {
  public_token: string | null
  matches: { code_hint: string; created_at: string }[]
  has_more: boolean
}

export default function FindBooking() {
  const [code, setCode] = useState('')
  const [phone, setPhone] = useState('')
  const [name, setName] = useState('')
  const [result, setResult] = useState<LookupResult | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const navigate = useNavigate()

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    setResult(null)
    try {
      const res = await api.post<LookupResult>('/orders/lookup', { code: code.trim().toUpperCase(), phone, name: name.trim() })
      if (res.public_token) navigate(`/booking/${res.public_token}`)
      else setResult(res)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <Seo title="Find My Booking | TravelBuddy" description="Securely find your TravelBuddy booking using the mobile number or booking code used when you booked." path="/find-booking" noIndex />
      <ScriptHeading as="h1" className="text-4xl">
        Find my booking
      </ScriptHeading>
      <p className="mt-2 text-sm text-muted-foreground">Find bookings using your mobile number. Your name is optional. If you have your booking code, add it to open the booking directly.</p>
      <TicketStub className="mt-6">
        <form onSubmit={submit} className="space-y-4">
          <TextInput label="Mobile number" required type="tel" inputMode="tel" autoComplete="tel" value={phone} onChange={(e) => { setPhone(e.target.value); setResult(null) }} />
          <TextInput label="Name (optional)" autoComplete="name" maxLength={120} value={name} onChange={(e) => { setName(e.target.value); setResult(null) }} />
          <TextInput label="Booking code (optional)" placeholder="TB-123456" maxLength={20} className="font-mono uppercase" value={code} onChange={(e) => setCode(e.target.value)} />
          {error && (
            <p className="text-sm font-medium text-danger" role="alert">
              {error}
            </p>
          )}
          <Button type="submit" variant="cta" size="lg" className="w-full" loading={busy}>
            <Search className="size-4" aria-hidden /> Find booking
          </Button>
        </form>
      </TicketStub>
      {result && <section aria-label="Matching bookings" className="mt-6 space-y-4" aria-live="polite">
        <h2 className="font-display text-xl font-bold text-heading">{result.matches.length} matching {result.matches.length === 1 ? 'booking' : 'bookings'}</h2>
        <ul className="space-y-3">{result.matches.map((match, index) => <li key={`${match.code_hint}-${index}`} className="rounded-xl border border-border bg-surface p-4"><p className="font-mono font-bold">{match.code_hint}</p><p className="mt-2 text-sm text-muted-foreground">Booked on {formatDate(match.created_at, { day: 'numeric', month: 'short', year: 'numeric' })}</p></li>)}</ul>
        {result.has_more && <p className="text-sm text-muted-foreground">Showing the latest 20 matches. Add a name or booking code to narrow the search.</p>}
        <p className="text-sm leading-relaxed text-muted-foreground">To view a booking’s private details, enter its full code from your confirmation email in the optional booking-code field above, then search again.</p>
      </section>}
    </div>
  )
}
