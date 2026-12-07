import { RefreshCw, TriangleAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '@/lib/cn'
import { STATUS_META } from '@/lib/constants'
import type { OrderStatus } from '@/lib/types'
import { Button } from './Button'

export function Spinner({ className }: { className?: string }) {
  return <span className={cn('inline-block size-6 animate-spin rounded-full border-2 border-primary border-t-transparent', className)} role="status" aria-label="Loading" />
}

export function PageLoader({ label = 'Packing your bag...' }: { label?: string }) {
  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-muted-foreground">
      <Spinner />
      <p className="font-script text-lg">{label}</p>
    </div>
  )
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-3 rounded-lg border border-border bg-surface p-6 text-center shadow-paper" role="alert">
      <TriangleAlert className="size-8 text-warning" aria-hidden />
      <p className="font-medium">{message}</p>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          <RefreshCw className="size-4" aria-hidden /> Try again
        </Button>
      )}
    </div>
  )
}

export function EmptyState({ title, children, icon }: { title: string; children?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border p-8 text-center">
      {icon}
      <p className="font-script text-2xl text-heading">{title}</p>
      {children && <div className="text-sm text-muted-foreground">{children}</div>}
    </div>
  )
}

const TONES = {
  success: 'bg-success/15 text-success',
  warning: 'bg-warning/15 text-warning',
  danger: 'bg-danger/15 text-danger',
  info: 'bg-info/15 text-info',
  muted: 'bg-surface-sunken text-muted-foreground',
} as const

export function Badge({ tone = 'muted', children, className }: { tone?: keyof typeof TONES; children: ReactNode; className?: string }) {
  return <span className={cn('inline-flex items-center gap-1 rounded-sm px-2 py-0.5 text-xs font-bold uppercase tracking-wide', TONES[tone], className)}>{children}</span>
}

export function StatusBadge({ status }: { status: OrderStatus }) {
  const meta = STATUS_META[status]
  return <Badge tone={meta.tone}>{meta.label}</Badge>
}
