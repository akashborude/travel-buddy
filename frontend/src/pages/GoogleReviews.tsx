import { ArrowUpRight, ChevronLeft, ChevronRight, Search, Star, UserRound } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router'
import { Button } from '@/components/ui/Button'
import { SelectInput, TextInput } from '@/components/ui/Field'
import { ErrorState, PageLoader } from '@/components/ui/Feedback'
import { Modal } from '@/components/ui/Modal'
import { Seo } from '@/components/seo/Seo'
import { useApi } from '@/hooks/useApi'
import { formatDate } from '@/lib/format'

interface Review {
  id: string; author: string | null; avatar_link: string; author_url: string
  rating: number; date: string; body: string; source_url: string; photos: string[]
}
interface Stats { count: number; average: number | null; ratings: Record<string, number>; with_photos: number }
interface ReviewPage { reviews: Review[]; total: number; stats: Stats; collection_stats: Stats; source_total: number; excluded_empty: number; has_more: boolean }
function titleCaseName(name: string) {
  return name.toLowerCase().replace(/(^|[\s'-])\p{L}/gu, letter => letter.toUpperCase())
}

function ReviewCard({ review }: { review: Review }) {
  const [expanded, setExpanded] = useState(false)
  const [photosOpen, setPhotosOpen] = useState(false)
  const author = review.author ? titleCaseName(review.author) : 'Google reviewer'
  const body = review.body.replace(/<br\s*\/?>/gi, '\n')
  return (
    <article id={`review-${review.id}`} className="review-note mb-5 inline-block w-full break-inside-avoid p-5">
      <div className="flex items-center gap-3">
        <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-full bg-surface-sunken text-heading" aria-hidden>{review.avatar_link ? <img src={review.avatar_link} alt="" loading="lazy" referrerPolicy="no-referrer" className="size-full object-cover" /> : review.author ? author.split(/\s+/).slice(0, 2).map(n => n[0]).join('') : <UserRound className="size-5" />}</span>
        <div className="min-w-0"><h2 className="break-words text-sm font-bold">{author}</h2><p className="mt-1 text-xs text-muted-foreground">Review #{review.id} · <time dateTime={review.date}>{formatDate(review.date, { day: 'numeric', month: 'short', year: 'numeric' })}</time></p></div>
      </div>
      <p className="mt-4 text-warning" aria-label={`${review.rating} out of 5 stars`}>{'★'.repeat(review.rating)}<span className="text-muted-foreground" aria-hidden>{'☆'.repeat(5 - review.rating)}</span></p>
      <p id={`review-text-${review.id}`} className={`mt-3 whitespace-pre-line break-words text-sm leading-7 ${expanded ? '' : 'line-clamp-5'}`}>{body}</p>
      <button type="button" aria-expanded={expanded} aria-controls={`review-text-${review.id}`} onClick={() => setExpanded(v => !v)} className="mt-2 min-h-11 text-sm font-semibold text-heading underline underline-offset-4">{expanded ? 'Show less' : 'Read full review'}</button>
      {review.photos.length > 0 && <div className="mt-3 grid grid-cols-3 gap-2">{review.photos.slice(0, 3).map((url, index) => <button type="button" key={url} onClick={() => setPhotosOpen(true)} aria-label={`Open ${review.photos.length} photos from review ${review.id}`} className="relative aspect-square overflow-hidden rounded-lg bg-surface-sunken"><img src={url} alt={`Review ${review.id}, photo ${index + 1}`} loading="lazy" referrerPolicy="no-referrer" className="size-full object-cover" />{index === 2 && review.photos.length > 3 && <span className="absolute inset-0 grid place-items-center bg-black/55 font-bold text-white">+{review.photos.length - 3}</span>}</button>)}</div>}
      <div className="mt-4 flex flex-wrap gap-x-4 border-t border-border pt-3 text-xs font-semibold text-heading">
        {review.source_url && <a href={review.source_url} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1 underline">View on Google Maps<ArrowUpRight className="size-3" aria-hidden /></a>}
        {review.author_url && <a href={review.author_url} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center underline">Reviewer profile</a>}
      </div>
      <Modal open={photosOpen} onClose={() => setPhotosOpen(false)} title={`Photos from review #${review.id}`} className="sm:max-w-4xl"><div className="grid gap-3 sm:grid-cols-2">{review.photos.map((url, index) => <a key={url} href={url} target="_blank" rel="noreferrer"><img src={url} alt={`Review ${review.id}, photo ${index + 1}`} loading="lazy" className="w-full rounded-lg" /></a>)}</div></Modal>
    </article>
  )
}

export default function GoogleReviewsPage() {
  const [params, setParams] = useSearchParams()
  const [query, setQuery] = useState(params.get('q') || '')
  const offset = Math.max(0, Number(params.get('offset')) || 0)
  const filters = { q: params.get('q') || '', rating: params.get('rating') ? Number(params.get('rating')) : null,
    photos_only: params.get('photos_only') === 'true', date_from: params.get('date_from') || null, date_to: params.get('date_to') || null }
  const apiParams = new URLSearchParams(params)
  apiParams.set('limit', '12')
  const data = useApi<ReviewPage>(`/reviews?${apiParams}`, { cacheable: false })
  useEffect(() => { setQuery(params.get('q') || '') }, [params])
  const change = (key: string, value: string) => {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value); else next.delete(key)
    if (key !== 'offset') next.delete('offset')
    setParams(next)
  }
  const submitSearch = (event: FormEvent) => { event.preventDefault(); change('q', query.trim()) }
  const stats = data.data?.collection_stats

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 md:py-16">
      <Seo
        title="TravelBuddy Reviews | Sahyadri Trek Experiences"
        description="Read traveller reviews and browse photos from TravelBuddy treks around Pune. Explore real experiences to help plan your next Sahyadri trip."
        path="/reviews"
      />
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">The trail, in their words</p>
      <div className="mt-3 flex flex-wrap items-end justify-between gap-5"><div><h1 className="font-display text-4xl font-bold text-heading md:text-5xl">Google Reviews</h1><p className="mt-4 max-w-xl leading-relaxed text-muted-foreground">Real experiences, shared by our travellers. Browse the stories, explore the photos and find what matters to your next trip.</p></div>{stats && <div className="rounded-2xl border border-border bg-surface px-6 py-4 shadow-paper"><p className="flex items-center gap-2 font-display text-4xl font-bold text-heading">{stats.average?.toFixed(2) ?? '—'}<Star className="size-6 fill-current text-warning" aria-hidden /></p><p className="mt-2 text-xs text-muted-foreground">From {stats.count} written reviews in this import</p></div>}</div>
      <section aria-label="Search and filter reviews" className="mt-8 rounded-2xl border border-border bg-surface p-5 shadow-paper">
        <form onSubmit={submitSearch} className="flex items-end gap-2"><div className="min-w-0 flex-1"><TextInput label="Search reviews" placeholder="Try safety, food, solo, Aadrai…" value={query} onChange={event => setQuery(event.target.value)} maxLength={200} /></div><Button type="submit" aria-label="Search"><Search className="size-4" aria-hidden /><span className="hidden sm:inline">Search</span></Button></form>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <SelectInput label="Rating" value={params.get('rating') || ''} onChange={e => change('rating', e.target.value)}><option value="">All ratings</option>{[5, 4, 3, 2, 1].map(n => <option key={n} value={n}>{n} stars ({stats?.ratings[String(n)] ?? 0})</option>)}</SelectInput>
          <SelectInput label="Sort by" value={params.get('sort') || 'newest'} onChange={e => change('sort', e.target.value)}><option value="newest">Newest first</option><option value="oldest">Oldest first</option><option value="highest">Highest rating</option><option value="lowest">Lowest rating</option><option value="longest">Most detailed</option></SelectInput>
          <TextInput label="From date" type="date" value={params.get('date_from') || ''} onChange={e => change('date_from', e.target.value)} />
          <TextInput label="To date" type="date" value={params.get('date_to') || ''} onChange={e => change('date_to', e.target.value)} />
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3"><label className="inline-flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={filters.photos_only} onChange={e => change('photos_only', e.target.checked ? 'true' : '')} className="size-4 accent-primary" />With photos only</label><Button variant="ghost" onClick={() => { setParams({}); setQuery('') }}>Clear filters</Button></div>
      </section>
      <div className="my-6 flex flex-wrap items-center justify-between gap-3"><p role="status" className="text-sm text-muted-foreground">{data.loading ? 'Loading reviews…' : `${data.data?.total ?? 0} matching reviews`}</p>{data.data && <p className="text-xs text-muted-foreground">{data.data.excluded_empty} entries without review text excluded</p>}</div>
      {data.error ? <ErrorState message={data.error} onRetry={data.reload} /> : data.loading && !data.data ? <PageLoader /> : data.data?.total === 0 ? <p className="rounded-xl border border-border bg-surface p-8 text-center text-muted-foreground">No reviews match these filters. Try a different search or clear the filters.</p> : <div className="columns-1 gap-5 sm:columns-2 lg:columns-3">{data.data?.reviews.map(review => <ReviewCard key={review.id} review={review} />)}</div>}
      {data.data && data.data.total > 0 && <nav aria-label="Review pages" className="mt-8 flex items-center justify-between gap-3"><Button variant="outline" disabled={offset === 0 || data.loading} onClick={() => change('offset', String(Math.max(0, offset - 12)))}><ChevronLeft className="size-4" aria-hidden />Previous</Button><p className="text-xs text-muted-foreground">Page {Math.floor(offset / 12) + 1} of {Math.ceil(data.data.total / 12)}</p><Button variant="outline" disabled={!data.data.has_more || data.loading} onClick={() => change('offset', String(offset + 12))}>Next<ChevronRight className="size-4" aria-hidden /></Button></nav>}
      <p className="mt-8 text-xs leading-relaxed text-muted-foreground">Reviews, author names, profile photos and shared review photos are shown from the supplied Google Maps export. Reviews without written text are excluded.</p>
    </div>
  )
}
