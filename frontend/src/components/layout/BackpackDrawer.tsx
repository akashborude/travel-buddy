import { Trash2, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect } from 'react'
import { Link, useNavigate } from 'react-router'
import { CoverImage } from '@/components/journal/Journal'
import { PaxStepper } from '@/components/trek/TrekBits'
import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/Feedback'
import { formatDateRange, formatINR, img } from '@/lib/format'
import { useCart } from '@/store/cart'

export function BackpackDrawer() {
  const { items, open, setOpen, total, updatePax, remove } = useCart()
  const navigate = useNavigate()

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, setOpen])

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="Your backpack">
          <motion.div className="absolute inset-0 bg-black/50" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
          <motion.aside
            className="absolute inset-x-0 bottom-0 flex max-h-[88dvh] flex-col rounded-t-xl border border-border bg-surface shadow-paper sm:inset-y-0 sm:left-auto sm:right-0 sm:max-h-none sm:w-[420px] sm:rounded-none sm:rounded-l-xl"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', stiffness: 380, damping: 36 }}
          >
            <header className="flex items-center justify-between border-b border-border px-5 py-4">
              <div>
                <h2 className="font-script text-2xl font-bold text-heading">Your Backpack</h2>
                <p className="text-xs text-muted-foreground">{items.length === 0 ? 'Nothing packed yet' : `${items.length} trek(s)`}</p>
              </div>
              <button type="button" onClick={() => setOpen(false)} className="grid size-9 place-items-center rounded-full hover:bg-surface-sunken" aria-label="Close backpack">
                <X className="size-5" aria-hidden />
              </button>
            </header>

            <div className="flex-1 space-y-3 overflow-y-auto p-5">
              {items.length === 0 ? (
                <EmptyState title="Your backpack is light. Too light.">
                  <Link to="/treks" onClick={() => setOpen(false)} className="font-semibold text-heading underline">
                    Find a trek
                  </Link>
                </EmptyState>
              ) : (
                items.map((item) => (
                  <div key={item.batchId} className="flex gap-3 rounded-lg border border-border bg-surface-raised p-3">
                    <div className="size-20 shrink-0 overflow-hidden rounded-md">
                      <CoverImage url={img(item.coverUrl, 200)} alt={item.trekTitle} seed={item.batchId} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display font-bold">{item.trekTitle}</p>
                      <p className="text-xs text-muted-foreground">{formatDateRange(item.startDate, item.endDate)}</p>
                      <div className="mt-2 flex items-center justify-between">
                        <PaxStepper value={item.pax} max={item.maxPax} onChange={(v) => updatePax(item.batchId, v)} />
                        <button type="button" onClick={() => remove(item.batchId)} className="grid size-9 place-items-center rounded-md text-danger hover:bg-danger/10" aria-label={`Remove ${item.trekTitle}`}>
                          <Trash2 className="size-4" aria-hidden />
                        </button>
                      </div>
                      <p className="mt-1 text-right text-sm font-semibold tabular">{formatINR(item.pax * item.price)}</p>
                    </div>
                  </div>
                ))
              )}
            </div>

            {items.length > 0 && (
              <footer className="border-t border-border p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">Estimated total</span>
                  <span className="font-display text-2xl font-bold tabular">{formatINR(total)}</span>
                </div>
                <Button
                  variant="cta"
                  size="lg"
                  className="w-full"
                  onClick={() => {
                    setOpen(false)
                    navigate('/checkout')
                  }}
                >
                  Board the Trek →
                </Button>
              </footer>
            )}
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  )
}
