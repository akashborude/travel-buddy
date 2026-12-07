import { ArrowLeft, ChevronLeft, ChevronRight, Images } from 'lucide-react'
import { useRef, useState } from 'react'
import { CoverImage } from '@/components/journal/Journal'
import { Modal } from '@/components/ui/Modal'
import { img } from '@/lib/format'

export function TrekGallery({ photos, title, seed }: { photos: string[]; title: string; seed: number }) {
  const images = [...new Set(photos.filter(Boolean))]
  const firstPhoto = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)
  const [selected, setSelected] = useState<number | null>(null)
  const active = selected === null ? null : Math.min(selected, images.length - 1)
  const showGrid = () => { setSelected(null); setOpen(true) }
  const move = (direction: number) => setSelected(index => ((index ?? 0) + direction + images.length) % images.length)

  if (images.length === 0) return <div className="aspect-[16/10] overflow-hidden rounded-xl"><CoverImage url="" alt={title} seed={seed} /></div>

  return (
    <>
      <div className={`grid gap-2 ${images.length > 1 ? 'grid-cols-2 md:grid-cols-3' : 'grid-cols-1'}`}>
        {images.slice(0, 3).map((url, index) => (
          <button key={url} type="button" onClick={showGrid} aria-label={`View all ${images.length} photos of ${title}`}
            className={`group relative overflow-hidden rounded-xl bg-surface-sunken ${index === 0 ? `aspect-[16/10] ${images.length > 1 ? 'col-span-2 md:row-span-2 md:aspect-auto md:h-[420px]' : ''}` : 'aspect-[16/9] md:aspect-auto md:h-[206px]'} ${images.length === 2 && index === 1 ? 'col-span-2 md:col-span-1 md:row-span-2 md:h-[420px]' : ''}`}>
            <img src={img(url, index === 0 ? 1200 : 500)} alt={`${title} — photo ${index + 1}`} loading={index === 0 ? 'eager' : 'lazy'} className="size-full object-cover transition-transform duration-300 motion-safe:group-hover:scale-105" />
            {index === Math.min(images.length, 3) - 1 && <span className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-2 bg-black/65 px-3 py-3 text-sm font-semibold text-white"><Images className="size-4" aria-hidden />{images.length > 3 ? `+${images.length - 3} more photos` : `View ${images.length === 1 ? 'photo' : `all ${images.length} photos`}`}</span>}
          </button>
        ))}
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title={`${title} · Photos`} className="sm:max-w-5xl">
        {active === null ? (
          <>
            <p className="mb-4 text-sm text-muted-foreground">{images.length} {images.length === 1 ? 'photo' : 'photos'} · Select a photo to enlarge it.</p>
            <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
              {images.map((url, index) => <button key={url} type="button" ref={index === 0 ? firstPhoto : undefined} onClick={() => setSelected(index)} aria-label={`Enlarge photo ${index + 1} of ${images.length}`} className="aspect-[4/3] overflow-hidden rounded-lg bg-surface-sunken"><img src={img(url, 700)} alt={`${title} — photo ${index + 1}`} loading="lazy" className="size-full object-cover" /></button>)}
            </div>
          </>
        ) : (
          <div onKeyDown={event => { if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); move(event.key === 'ArrowLeft' ? -1 : 1) } }}>
            <button type="button" autoFocus onClick={() => { setSelected(null); requestAnimationFrame(() => firstPhoto.current?.focus()) }} className="mb-3 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-heading"><ArrowLeft className="size-4" aria-hidden />All photos</button>
            <div className="flex h-[50dvh] items-center justify-center overflow-hidden rounded-lg bg-surface-sunken sm:h-[60dvh]"><img src={images[active]} alt={`${title} — photo ${active + 1}`} className="size-full object-contain" /></div>
            <div className="mt-3 flex items-center justify-between gap-3">
              <button type="button" disabled={images.length < 2} onClick={() => move(-1)} aria-label="Previous photo" className="grid size-11 place-items-center rounded-full border border-border text-heading disabled:opacity-40"><ChevronLeft className="size-5" aria-hidden /></button>
              <p className="text-sm text-muted-foreground" aria-live="polite" aria-atomic="true">Photo {active + 1} of {images.length}</p>
              <button type="button" disabled={images.length < 2} onClick={() => move(1)} aria-label="Next photo" className="grid size-11 place-items-center rounded-full border border-border text-heading disabled:opacity-40"><ChevronRight className="size-5" aria-hidden /></button>
            </div>
          </div>
        )}
      </Modal>
    </>
  )
}
