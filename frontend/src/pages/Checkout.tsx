import { CouponField } from '@/components/booking/CouponField'
import { OrderTotals } from '@/components/booking/OrderTotals'
import { Lock, Ticket } from 'lucide-react'
import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { Turnstile, turnstileEnabled } from '@/components/booking/Turnstile'
import { ScriptHeading, TicketStub } from '@/components/journal/Journal'
import { Seo } from '@/components/seo/Seo'
import { Button, buttonClass } from '@/components/ui/Button'
import { SelectInput, TextArea, TextInput } from '@/components/ui/Field'
import { EmptyState } from '@/components/ui/Feedback'
import { api, errorMessage } from '@/lib/api'
import { formatDateRange, formatINR } from '@/lib/format'
import type { Booking, Participant, Quote } from '@/lib/types'
import { useAppSelector } from '@/store/hooks'
import { useCart } from '@/store/cart'
import { useConfig } from '@/store/config'

const CONTACT_KEY = 'tb-contact-v1'
const PHONE_RE = /^(?:\+?91[\s-]?|0)?[6-9]\d{4}[\s-]?\d{5}$/

interface Contact {
  name: string
  email: string
  phone: string
  emergencyName: string
  emergencyPhone: string
}

const EMPTY_CONTACT: Contact = { name: '', email: '', phone: '', emergencyName: '', emergencyPhone: '' }

function loadContact(): Contact {
  try {
    const saved = JSON.parse(localStorage.getItem(CONTACT_KEY) ?? 'null') as Partial<Contact> | null
    return { ...EMPTY_CONTACT, ...(saved ?? {}) }
  } catch {
    return EMPTY_CONTACT
  }
}

export default function Checkout() {
  const { items, total, clear } = useCart()
  const config = useConfig()
  const navigate = useNavigate()
  const visitor = useAppSelector(state => state.visitor)
  const [contact, setContact] = useState<Contact>(() => {
    const saved = loadContact()
    return { ...saved, name: saved.name || visitor.name, phone: saved.phone || visitor.phone }
  })
  const [people, setPeople] = useState<Record<number, Participant[]>>({})
  const [pickup, setPickup] = useState<Record<number, string>>({})
  const [quote, setQuote] = useState<Quote | null>(null)
  const [notes, setNotes] = useState('')
  const [terms, setTerms] = useState(false)
  const [token, setToken] = useState('')
  const [busy, setBusy] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const onToken = useCallback((t: string) => setToken(t), [])

  useEffect(() => {
    setPeople((prev) => {
      const next: Record<number, Participant[]> = {}
      for (const item of items) {
        const rows = prev[item.batchId] ?? []
        next[item.batchId] = Array.from({ length: item.pax }, (_, i) => rows[i] ?? { name: '', age: 0, gender: '' })
      }
      return next
    })
    setPickup((prev) => {
      const next: Record<number, string> = {}
      for (const item of items) next[item.batchId] = prev[item.batchId] ?? item.pickupPoints[0] ?? ''
      return next
    })
  }, [items])

  if (items.length === 0)
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <Seo title="Checkout | TravelBuddy" description="Complete your TravelBuddy trek booking." path="/checkout" noIndex />
        <EmptyState title="Your backpack is empty">
          <Link to="/treks" className={buttonClass('cta', 'md', 'mt-3')}>
            Find a trek
          </Link>
        </EmptyState>
      </div>
    )

  const setPerson = (batchId: number, idx: number, patch: Partial<Participant>) =>
    setPeople((prev) => ({ ...prev, [batchId]: (prev[batchId] ?? []).map((p, i) => (i === idx ? { ...p, ...patch } : p)) }))

  const validate = () => {
    const e: Record<string, string> = {}
    if (contact.name.trim().length < 2) e.name = 'Please enter your full name'
    if (!/^\S+@\S+\.\S+$/.test(contact.email)) e.email = 'Enter a valid email'
    if (!PHONE_RE.test(contact.phone.trim())) e.phone = 'Enter a valid 10-digit mobile number'
    if (contact.emergencyName.trim().length < 2) e.emergencyName = 'Required'
    if (!PHONE_RE.test(contact.emergencyPhone.trim())) e.emergencyPhone = 'Enter a valid 10-digit mobile number'
    for (const item of items) {
      ;(people[item.batchId] ?? []).forEach((p, i) => {
        if (p.name.trim().length < 2) e[`p-${item.batchId}-${i}-name`] = 'Name required'
        if (!p.age || p.age < 5 || p.age > 90) e[`p-${item.batchId}-${i}-age`] = 'Age 5-90'
      })
    }
    if (!terms) e.terms = 'Please accept to continue'
    if (turnstileEnabled && !token) e.captcha = 'Please complete the captcha'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const submit = async (ev: FormEvent) => {
    ev.preventDefault()
    if (!validate()) {
      toast.error('Please fix the highlighted fields')
      return
    }
    setBusy(true)
    try {
      localStorage.setItem(CONTACT_KEY, JSON.stringify(contact))
    } catch {
      /* ignore */
    }
    try {
      const booking = await api.post<Booking>('/orders', {
        customer: { name: contact.name, email: contact.email, phone: contact.phone },
        items: items.map((i) => ({
          batch_id: i.batchId,
          pax: i.pax,
          pickup_point: pickup[i.batchId] ?? '',
          participants: (people[i.batchId] ?? []).map((p) => ({ name: p.name.trim(), age: Number(p.age), gender: p.gender })),
        })),
        emergency_contact_name: contact.emergencyName,
        emergency_contact_phone: contact.emergencyPhone,
        notes,
        accept_terms: terms,
        coupon_code: quote?.code ?? null,
        turnstile_token: token,
      })
      clear()
      navigate(`/booking/${booking.public_token}`, { replace: true })
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="mx-auto grid max-w-6xl gap-8 px-4 py-8 lg:grid-cols-[1fr_360px]">
      <Seo title="Checkout | TravelBuddy" description="Complete your TravelBuddy trek booking." path="/checkout" noIndex />
      <div className="space-y-6">
        <ScriptHeading as="h1" className="text-4xl">
          Board the Trek
        </ScriptHeading>

        <TicketStub header={<p className="flex items-center gap-2 font-bold"><Ticket className="size-4" aria-hidden /> Contact details</p>}>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextInput label="Full name" required autoComplete="name" value={contact.name} error={errors.name} onChange={(e) => setContact({ ...contact, name: e.target.value })} />
            <TextInput label="Mobile number" required type="tel" inputMode="tel" autoComplete="tel" placeholder="98765 43210" value={contact.phone} error={errors.phone} hint="Booking updates on WhatsApp" onChange={(e) => setContact({ ...contact, phone: e.target.value })} />
            <TextInput label="Email" required type="email" autoComplete="email" value={contact.email} error={errors.email} hint="Confirmation is sent here" wrapperClassName="sm:col-span-2" onChange={(e) => setContact({ ...contact, email: e.target.value })} />
            <TextInput label="Emergency contact name" required value={contact.emergencyName} error={errors.emergencyName} onChange={(e) => setContact({ ...contact, emergencyName: e.target.value })} />
            <TextInput label="Emergency contact phone" required type="tel" inputMode="tel" value={contact.emergencyPhone} error={errors.emergencyPhone} onChange={(e) => setContact({ ...contact, emergencyPhone: e.target.value })} />
          </div>
        </TicketStub>

        {items.map((item) => (
          <TicketStub
            key={item.batchId}
            header={
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-display font-bold">{item.trekTitle}</p>
                <p className="text-sm opacity-90">
                  {formatDateRange(item.startDate, item.endDate)} · {item.pax} {item.pax === 1 ? 'person' : 'people'}
                </p>
              </div>
            }
          >
            {item.pickupPoints.length > 0 && (
              <SelectInput label="Pickup point" value={pickup[item.batchId] ?? ''} onChange={(e) => setPickup({ ...pickup, [item.batchId]: e.target.value })} wrapperClassName="mb-4 max-w-sm">
                {item.pickupPoints.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </SelectInput>
            )}
            <div className="space-y-4">
              {(people[item.batchId] ?? []).map((p, i) => (
                <div key={i} className="grid gap-3 rounded-md border border-dashed border-border p-3 sm:grid-cols-[1fr_100px_140px]">
                  <TextInput label={`Traveller ${i + 1} name`} required value={p.name} error={errors[`p-${item.batchId}-${i}-name`]} onChange={(e) => setPerson(item.batchId, i, { name: e.target.value })} />
                  <TextInput label="Age" required type="number" inputMode="numeric" min={5} max={90} value={p.age || ''} error={errors[`p-${item.batchId}-${i}-age`]} onChange={(e) => setPerson(item.batchId, i, { age: Number(e.target.value) })} />
                  <SelectInput label="Gender" value={p.gender} onChange={(e) => setPerson(item.batchId, i, { gender: e.target.value as Participant['gender'] })}>
                    <option value="">Prefer not to say</option>
                    <option value="female">Female</option>
                    <option value="male">Male</option>
                    <option value="other">Other</option>
                  </SelectInput>
                </div>
              ))}
              {contact.name && !people[item.batchId]?.[0]?.name && (
                <button type="button" className="text-sm font-semibold text-heading underline" onClick={() => setPerson(item.batchId, 0, { name: contact.name })}>
                  I'm traveller 1
                </button>
              )}
            </div>
          </TicketStub>
        ))}

        <TextArea label="Anything we should know? (optional)" value={notes} maxLength={1000} onChange={(e) => setNotes(e.target.value)} placeholder="Food preference, medical condition, joining from a different city..." />
      </div>

      <aside className="lg:sticky lg:top-24 lg:self-start">
        <TicketStub header={<p className="font-bold">Order summary</p>}>
          <ul className="space-y-3 text-sm">
            {items.map((i) => (
              <li key={i.batchId} className="flex justify-between gap-3">
                <span>
                  {i.trekTitle}
                  <br />
                  <span className="text-xs text-muted-foreground">
                    {i.pax} × {formatINR(i.price)}
                  </span>
                </span>
                <span className="font-semibold tabular">{formatINR(i.pax * i.price)}
                  {!!quote?.items.find(line => line.batch_id === i.batchId)?.discount && <small className="block text-success">-{formatINR(quote.items.find(line => line.batch_id === i.batchId)!.discount)}</small>}
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-4 space-y-4 border-t border-dashed border-border pt-4">
            <CouponField lines={items.map(i => ({ batch_id: i.batchId, pax: i.pax }))} onChange={setQuote} />
            <OrderTotals subtotal={quote?.subtotal ?? total} discount={quote?.discount_amount ?? 0} total={quote?.total ?? total} code={quote?.code} />
          </div>
          <label className="mt-4 flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1 size-4 accent-[var(--primary)]" checked={terms} onChange={(e) => setTerms(e.target.checked)} />
            <span>I agree to the trek rules and cancellation policy, and to receive booking updates on WhatsApp & email.</span>
          </label>
          {errors.terms && <p className="mt-1 text-xs font-medium text-danger">{errors.terms}</p>}
          <div className="mt-4">
            <Turnstile onToken={onToken} />
            {errors.captcha && <p className="text-xs font-medium text-danger">{errors.captcha}</p>}
          </div>
          <Button type="submit" variant="cta" size="lg" loading={busy} className="mt-4 w-full">
            Proceed to Payment →
          </Button>
          <p className="mt-3 flex items-center gap-1 text-xs text-muted-foreground">
            <Lock className="size-3" aria-hidden /> Your seats are held for {config.seat_hold_minutes} minutes after this step.
          </p>
        </TicketStub>
      </aside>
    </form>
  )
}
