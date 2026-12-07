import { Camera } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Polaroid, ScriptHeading } from '@/components/journal/Journal'
import { Lightbox } from '@/components/journal/Lightbox'
import { Seo } from '@/components/seo/Seo'
import { EmptyState, ErrorState, PageLoader } from '@/components/ui/Feedback'
import { useApi } from '@/hooks/useApi'
import { cn } from '@/lib/cn'
import { img } from '@/lib/format'
import type { MediaItem, TrekSummary } from '@/lib/types'

/** Public photo wall: every picture uploaded to the site, newest first. */
export default function PhotoWall() {
  const [params, setParams] = useSearchParams()
  const trek = params.get('trek') ?? ''
  const treks = useApi<TrekSummary[]>('/treks')
  const { data, error, loading, reload } = useApi<MediaItem[]>(`/gallery?limit=200${trek ? `&trek_slug=${encodeURIComponent(trek)}` : ''}`)
  const [open, setOpen] = useState<number | null>(null)
  const photos = data ?? []

  const setTrek = (slug: string) => {
    const next = new URLSearchParams(params)
    if (slug) next.set('trek', slug)
    else next.delete('trek')
    setParams(next, { replace: true })
  }

  const chip = (active: boolean) => cn('shrink-0 rounded-full border px-4 py-1.5 text-sm font-semibold', active ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-surface')

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <Seo
        title="Trek Photos & Gallery | TravelBuddy Tours & Treks"
        description="Browse photos from TravelBuddy treks, waterfalls, forts and outdoor trips around Pune and across the Sahyadri."
        path="/gallery"
      />
      <ScriptHeading as="h1" className="text-4xl md:text-5xl">
        The Photo Wall
      </ScriptHeading>
      <p className="mt-2 text-muted-foreground">Every memory from every TravelBuddy trail, in one place.</p>

      <div className="scrollbar-none mt-6 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter photos by trek">
        <button type="button" onClick={() => setTrek('')} aria-pressed={!trek} className={chip(!trek)}>
          All photos
        </button>
        {(treks.data ?? []).map((t) => (
          <button key={t.id} type="button" onClick={() => setTrek(t.slug)} aria-pressed={trek === t.slug} className={chip(trek === t.slug)}>
            {t.title}
          </button>
        ))}
      </div>

      <div className="mt-8">
        {loading && !data ? (
          <PageLoader label="Developing the film..." />
        ) : error && !data ? (
          <ErrorState message={error} onRetry={reload} />
        ) : photos.length === 0 ? (
          <EmptyState title="No photos here yet" icon={<Camera className="size-8 text-muted-foreground" aria-hidden />}>
            Photos from past batches will appear here.
          </EmptyState>
        ) : (
          <div className="columns-2 gap-5 md:columns-3 lg:columns-4 [&>*]:mb-5">
            {photos.map((m, i) => (
              <button key={m.id} type="button" onClick={() => setOpen(i)} className="block w-full break-inside-avoid text-left" aria-label={`Open photo ${i + 1}${m.trek_title ? ` from ${m.trek_title}` : ''}`}>
                <Polaroid seed={m.id} caption={m.trek_title || undefined} tape={i % 4 === 0}>
                  <img src={img(m.url, 500)} alt={m.caption || m.trek_title || 'TravelBuddy photo'} loading="lazy" className="w-full" />
                </Polaroid>
                {m.batch_label && <p className="mt-1 text-center text-xs text-muted-foreground">{m.batch_label}</p>}
              </button>
            ))}
          </div>
        )}
      </div>

      <Lightbox
        photos={photos}
        index={open}
        onChange={setOpen}
        footer={(m) => (
          <>
            {m.trek_slug ? (
              <Link to={`/treks/${m.trek_slug}`} className="underline" onClick={(e) => e.stopPropagation()}>
                {m.trek_title}
              </Link>
            ) : (
              m.caption
            )}
            {m.batch_label && <span className="ml-2 opacity-75">{m.batch_label}</span>}
          </>
        )}
      />
    </div>
  )
}
