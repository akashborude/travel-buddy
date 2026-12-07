import { formatINR } from '@/lib/format'

/** Subtotal / discount / total block for checkout, ticket and admin order cards. */
export function OrderTotals({ subtotal, discount, total, code }: { subtotal: number; discount: number; total: number; code?: string | null }) {
  return (
    <dl className="space-y-1 text-sm">
      {discount > 0 && (
        <>
          <div className="flex justify-between">
            <dt className="text-muted-foreground">Subtotal</dt>
            <dd className="tabular">{formatINR(subtotal)}</dd>
          </div>
          <div className="flex justify-between text-success">
            <dt>Discount{code ? ` (${code})` : ''}</dt>
            <dd className="tabular">−{formatINR(discount)}</dd>
          </div>
        </>
      )}
      <div className="flex items-baseline justify-between border-t border-dashed border-border pt-2">
        <dt className="font-semibold">{discount > 0 ? 'Total to pay' : 'Total'}</dt>
        <dd className="font-display text-2xl font-bold tabular">{formatINR(total)}</dd>
      </div>
    </dl>
  )
}
