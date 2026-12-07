import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { Link } from 'react-router'
import { Button } from '@/components/ui/Button'
import { TextInput } from '@/components/ui/Field'
import { Modal } from '@/components/ui/Modal'
import { api, errorMessage } from '@/lib/api'
import type { LeadCreated } from '@/lib/types'
import { getAttribution } from '@/lib/utm'
import { normalizePhone } from '@/store/visitorSlice'

/** Required name and phone prompt. No OTP or login. */
export function LeadModal({
  open,
  onDone,
}: {
  open: boolean
  onDone: (v: { name: string; phone: string; leadId: number | null }) => void
}) {
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [errors, setErrors] = useState<{ name?: string; phone?: string }>({})
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const cleanName = name.replace(/\s+/g, ' ').trim()
    const cleanPhone = normalizePhone(phone)
    const next: typeof errors = {}
    if (cleanName.length < 2) next.name = 'Please enter your name'
    if (!cleanPhone) next.phone = 'Enter a valid 10-digit mobile number'
    setErrors(next)
    if (next.name || next.phone || !cleanPhone) return
    setBusy(true)
    try {
      const res = await api.post<LeadCreated>('/leads', { name: cleanName, phone: cleanPhone, source: 'welcome_popup', ...getAttribution() })
      onDone({ name: res.name, phone: cleanPhone, leadId: res.id })
    } catch (err) {
      // Never block the visitor: remember them locally and carry on.
      toast.error(errorMessage(err))
      onDone({ name: cleanName, phone: cleanPhone, leadId: null })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Modal open={open} onClose={() => {}} hideClose title="Before you explore…">
      <p className="text-sm text-muted-foreground">Tell us who you are and our trek team can help you pick the right weekend.</p>
      <form onSubmit={submit} className="mt-4 space-y-4" noValidate>
        <TextInput label="Your name" required autoComplete="name" placeholder="John Doe" value={name} error={errors.name} onChange={(e) => setName(e.target.value)} maxLength={120} />
        <div className="relative">
          <TextInput
            label="Mobile number"
            required
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            placeholder="98765 43210"
            className="pl-12"
            value={phone}
            error={errors.phone}
            onChange={(e) => setPhone(e.target.value)}
            maxLength={14}
          />
          <span className="pointer-events-none absolute left-3 top-[38px] text-sm font-semibold text-muted-foreground" aria-hidden>
            +91
          </span>
        </div>
        <p className="text-xs text-muted-foreground">
          We'll only use this to help plan your trek — no spam.{' '}
          <Link to="/privacy" className="font-semibold text-heading underline underline-offset-2">Privacy</Link>
        </p>
        <Button type="submit" variant="cta" size="lg" className="w-full" loading={busy}>
          Let's go
        </Button>
      </form>
    </Modal>
  )
}
