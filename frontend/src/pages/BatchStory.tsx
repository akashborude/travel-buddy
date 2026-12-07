import { ChevronLeft, Share2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { MountainArt, Polaroid, ScriptHeading } from '@/components/journal/Journal'
import { Lightbox } from '@/components/journal/Lightbox'
import { Seo } from '@/components/seo/Seo'
import { buttonClass } from '@/components/ui/Button'
import { EmptyState, ErrorState, PageLoader } from '@/components/ui/Feedback'
import { useApi } from '@/hooks/useApi'
import { formatDateRange, img } from '@/lib/format'
import type { BatchDetail } from '@/lib/types'

export default function BatchStory() {
  const { id = '' } = useParams()
  const { data, error, loading, reload } = useApi<BatchDetail>(`/batches/${encodeURIComponent(id)}`)
  const [open, setOpen] = useState<number | null>(null)
  const images = (data?.media ?? []).filter((m) => m.kind === 'image')

  if (loading && !data) return <PageLoader />
  if (error && !data)
    return (
      <div className="px-4 py-16">
        <ErrorState message={error} onRetry={reload} />
      </div>
    )
  if (!data) return null

  const shareText = `Relive our ${data.trek.title} batch (${formatDateRange(data.start_date, data.end_date)}) with TravelBuddy! ${window.location.href}`

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <Seo
        title={`${data.trek.title} Trek Photos & Story | TravelBuddy`}
        description={`Photos and memories from the TravelBuddy ${data.trek.title} trek batch (${formatDateRange(data.start_date, data.end_date)}).`}
        path={`/stories/${encodeURIComponent(id)}`}
        image={images[0]?.url}
      />
      <Link to="/past-trips" className="inline-flex items-center gap-1 text-sm font-semibold text-muted-foreground hover:text-heading">
        <ChevronLeft className="size-4" aria-hidden /> All stories
      </Link>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <ScriptHeading as="h1" className="text-4xl md:text-5xl">
            {data.trek.title}
          </ScriptHeading>
          <p className="mt-1 font-semibold text-muted-foreground">Batch of {formatDateRange(data.start_date, data.end_date)}</p>
        </div>
        <div className="flex gap-2">
          <a className={buttonClass('whatsapp', 'md')} href={`https://wa.me/?text=${encodeURIComponent(shareText)}`} target="_blank" rel="noreferrer">
            <Share2 className="size-4" aria-hidden /> Share
          </a>
          <Link to={`/treks/${data.trek.slug}`} className={buttonClass('cta', 'md')}>
            Book next batch
          </Link>
        </div>
      </div>

      {images.length === 0 ? (
        <div className="mt-10">
          <EmptyState title="Photos are being developed..." icon={<div className="h-24 w-40 overflow-hidden rounded-md"><MountainArt seed={data.trek.id} /></div>}>
            Check back soon!
          </EmptyState>
        </div>
      ) : (
        <div className="mt-10 columns-2 gap-6 md:columns-3 lg:columns-4 [&>*]:mb-6">
          {images.map((m, i) => (
            <button key={m.id} type="button" onClick={() => setOpen(i)} className="block w-full break-inside-avoid text-left" aria-label={`Open photo ${i + 1}`}>
              <Polaroid seed={m.id} caption={m.caption || undefined} tape={i % 3 === 0}>
                <img src={img(m.url, 500)} alt={m.caption || `${data.trek.title} photo ${i + 1}`} loading="lazy" className="w-full" />
              </Polaroid>
            </button>
          ))}
        </div>
      )}

      {data.experiences.length > 0 && (
        <section className="mt-12 grid gap-4 md:grid-cols-2">
          {data.experiences.map((e) => (
            <blockquote key={e.id} className="rounded-lg border border-border bg-surface p-5">
              <p className="text-warning">{'★'.repeat(e.rating)}</p>
              <p className="mt-1 font-script text-xl">“{e.body}”</p>
              <footer className="mt-2 text-sm font-semibold text-muted-foreground">— {e.name}</footer>
            </blockquote>
          ))}
        </section>
      )}

      <Lightbox photos={images} index={open} onChange={setOpen} />
    </div>
  )
}
