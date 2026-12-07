import { Tag, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/Button'
import { inputClass } from '@/components/ui/Field'
import { api, errorMessage } from '@/lib/api'
import { cn } from '@/lib/cn'
import type { Quote } from '@/lib/types'

export interface QuoteLine {
  batch_id: number
  pax: number
}

/** Suggests the best default group code for the largest party in the backpack (client-side hint only). */
export function suggestCode(lines: QuoteLine[]): string | null {
  const max = Math.max(0, ...lines.map((l) => l.pax))
  if (max >= 5) return 'BULKBULK'
  if (max >= 3) return 'TRIOTRIO'
  if (max === 2) return 'DUODUO'
  return null
}

/**
 * "Have a coupon?" for checkout. The server is the source of truth for every amount.
 * Re-quotes when the backpack changes; drops the code with a toast if it stops qualifying.
 */
export function CouponField({ lines, onChange }: { lines: QuoteLine[]; onChange: (quote: Quote | null) => void }) {
  const [input, setInput] = useState('')
  const [applied, setApplied] = useState<Quote | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const key = JSON.stringify(lines)
  const lastKey = useRef(key)
  const generation = useRef(0)
  const inFlight = useRef(false)
  useEffect(() => () => { generation.current += 1 }, [])

  const apply = useCallback(
    async (raw: string, silent = false) => {
      const code = raw.trim().toUpperCase()
      if (!code || lines.length === 0 || inFlight.current) return
      inFlight.current = true
      const request = ++generation.current
      setApplied(null)
      onChange(null)
      setBusy(true)
      setError('')
      try {
        const q = await api.post<Quote>('/coupons/quote', { code, items: lines })
        if (request !== generation.current) return
        if (q.valid) {
          setApplied(q)
          setInput(q.code)
          onChange(q)
          if (!silent) toast.success(q.message)
        } else {
          setApplied(null)
          onChange(null)
          if (silent) toast.error(`${code} was removed: ${q.message}`)
          else setError(q.message)
        }
      } catch (err) {
        if (request === generation.current) setError(errorMessage(err))
      } finally {
        if (request === generation.current) { inFlight.current = false; setBusy(false) }
      }
    },
    [lines, onChange],
  )

  useEffect(() => {
    if (key === lastKey.current) return
    lastKey.current = key
    generation.current += 1
    inFlight.current = false
    setBusy(false)
    setApplied(null)
    onChange(null)
    if (applied) void apply(applied.code, true)
  }, [key, applied, apply, onChange])

  const remove = () => {
    generation.current += 1
    inFlight.current = false
    setBusy(false)
    setApplied(null)
    setInput('')
    setError('')
    onChange(null)
  }
  const suggestion = !applied ? suggestCode(lines) : null

  return (
    <div className="space-y-2">
      {applied ? (
        <div className="flex items-center justify-between gap-2 rounded-md bg-success/10 px-3 py-2 text-sm text-success">
          <span className="flex items-center gap-1.5 font-semibold">
            <Tag className="size-4" aria-hidden /> <span className="font-mono">{applied.code}</span> applied
          </span>
          <button type="button" onClick={remove} className="inline-flex items-center gap-1 text-xs font-semibold underline">
            <X className="size-3" aria-hidden /> Remove
          </button>
        </div>
      ) : (
        <div className="flex gap-2">
          <label className="sr-only" htmlFor="coupon-code">
            Coupon code
          </label>
          <input
            id="coupon-code"
            onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); void apply(input) } }}
            value={input}
            onChange={(e) => setInput(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 20))}
            placeholder="Have a coupon?"
            autoComplete="off"
            className={cn(inputClass, 'h-10 font-mono uppercase')}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'coupon-error' : undefined}
          />
          <Button type="button" onClick={() => void apply(input)} variant="outline" size="sm" className="h-10" loading={busy} disabled={!input.trim()}>
            Apply
          </Button>
        </div>
      )}
      {error && (
        <p id="coupon-error" className="text-xs font-medium text-danger" role="alert">
          {error}
        </p>
      )}
      {suggestion && !error && (
        <button type="button" onClick={() => void apply(suggestion)} className="rounded-full border border-dashed border-primary px-3 py-1 text-xs font-semibold text-heading">
          Try <span className="font-mono">{suggestion}</span> for your group
        </button>
      )}
    </div>
  )
}
