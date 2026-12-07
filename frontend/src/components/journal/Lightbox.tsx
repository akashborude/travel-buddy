import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { useCallback, useEffect, type ReactNode } from 'react'
import { img } from '@/lib/format'
import type { MediaItem } from '@/lib/types'

/** Full-screen photo viewer shared by the Photo Wall and batch story pages. Keyboard: ← → Esc. */
export function Lightbox({ photos, index, onChange, footer }: { photos: MediaItem[]; index: number | null; onChange: (i: number | null) => void; footer?: (m: MediaItem) => ReactNode }) {
  const step = useCallback((d: number) => onChange(index === null ? null : (index + d + photos.length) % photos.length), [index, photos.length, onChange])

  useEffect(() => {
    if (index === null) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onChange(null)
      if (e.key === 'ArrowRight') step(1)
      if (e.key === 'ArrowLeft') step(-1)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [index, step, onChange])

  const current = index !== null ? photos[index] : undefined
  return (
    <AnimatePresence>
      {current && (
        <motion.div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4" role="dialog" aria-modal="true" aria-label="Photo viewer" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => onChange(null)}>
          <img src={img(current.url, 1600)} alt={current.caption || ''} className="max-h-full max-w-full rounded-md object-contain" onClick={(e) => e.stopPropagation()} />
          {footer && <div className="absolute inset-x-0 bottom-4 text-center text-sm text-white/90">{footer(current)}</div>}
          <button type="button" className="absolute right-4 top-4 grid size-10 place-items-center rounded-full bg-white/15 text-white" onClick={() => onChange(null)} aria-label="Close">
            <X className="size-5" aria-hidden />
          </button>
          {photos.length > 1 && (
            <>
              <button type="button" className="absolute left-3 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/15 text-white" onClick={(e) => { e.stopPropagation(); step(-1) }} aria-label="Previous photo">
                <ChevronLeft className="size-6" aria-hidden />
              </button>
              <button type="button" className="absolute right-3 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white/15 text-white" onClick={(e) => { e.stopPropagation(); step(1) }} aria-label="Next photo">
                <ChevronRight className="size-6" aria-hidden />
              </button>
            </>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  )
}
