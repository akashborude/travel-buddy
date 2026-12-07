import { ArrowLeft, ArrowRight, ArrowUpRight, Star } from 'lucide-react'
import { useEffect, useState } from 'react'
import reviews from '@/data/googleReviews.json'
import { formatDate } from '@/lib/format'

export function ReviewStars({ rating }: { rating: number }) {
  return <span className="inline-flex gap-0.5 text-warning" role="img" aria-label={`${rating} out of 5 stars`}>{[1, 2, 3, 4, 5].map(star => <Star key={star} className={`size-4 ${star <= rating ? 'fill-current' : ''}`} aria-hidden />)}</span>
}

function ReviewCard({ review }: { review: typeof reviews.reviews[number] }) {
  const [expanded, setExpanded] = useState(false)
  const author = review.author || 'Google reviewer'
  return (
    <article className="flex min-w-0 flex-col rounded-2xl border border-border bg-surface p-6 shadow-paper">
      <div className="flex items-center gap-3">
        <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-full bg-surface-sunken font-display font-bold text-heading" aria-hidden>{review.authorPhoto ? <img src={review.authorPhoto} alt="" loading="lazy" referrerPolicy="no-referrer" className="size-full object-cover" /> : author.split(/\s+/).slice(0, 2).map(word => word[0]).join('')}</span>
        <div className="min-w-0"><h3 className="break-words text-sm font-bold">{author}</h3><p className="mt-1 text-xs text-muted-foreground">Google review</p></div>
      </div>
      <div className="mt-5"><ReviewStars rating={review.rating} /></div>
      <blockquote id={`google-review-${review.id}`} className={`mt-3 whitespace-pre-line break-words text-sm leading-7 ${expanded ? '' : 'line-clamp-5'}`}>{review.body}</blockquote>
      <button type="button" aria-expanded={expanded} aria-controls={`google-review-${review.id}`} onClick={() => setExpanded(!expanded)} className="mt-2 min-h-11 self-start text-sm font-semibold text-heading underline underline-offset-4">{expanded ? 'Show less' : 'Read full review'}<span className="sr-only"> by {author}</span></button>
      {review.photos.length > 0 && <div className="mt-3 flex gap-2">{review.photos.slice(0, 3).map((photo, index) => <a key={photo} href={photo} target="_blank" rel="noreferrer" aria-label={`Open photo ${index + 1} from ${author}'s review`}><img src={photo} alt="" loading="lazy" referrerPolicy="no-referrer" className="size-14 rounded-lg object-cover" /></a>)}</div>}
      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-xs text-muted-foreground">
        <time dateTime={review.date} className="mt-4">{formatDate(review.date, { day: 'numeric', month: 'short', year: 'numeric' })}</time>
        <a href={review.sourceUrl} target="_blank" rel="noreferrer" className="mt-4 inline-flex min-h-11 items-center gap-1 font-semibold text-heading underline">View on Google <ArrowUpRight className="size-3" aria-hidden /><span className="sr-only">: review by {author} (opens a new tab)</span></a>
      </div>
    </article>
  )
}

export function GoogleReviews() {
  const [page, setPage] = useState(0)
  const [pageSize, setPageSize] = useState(1)
  useEffect(() => {
    const medium = window.matchMedia('(min-width: 640px)')
    const large = window.matchMedia('(min-width: 1024px)')
    const update = () => { setPageSize(large.matches ? 3 : medium.matches ? 2 : 1); setPage(0) }
    update()
    medium.addEventListener('change', update)
    large.addEventListener('change', update)
    return () => { medium.removeEventListener('change', update); large.removeEventListener('change', update) }
  }, [])
  const pages = Math.ceil(reviews.reviews.length / pageSize)
  const start = page * pageSize
  return (
    <section id="reviews" aria-labelledby="google-reviews-heading" className="scroll-mt-20 border-y border-border bg-surface-sunken/40 py-16 md:py-20">
      <div className="mx-auto max-w-6xl px-4">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-xl">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">Good company. Great stories.</p>
            <h2 id="google-reviews-heading" className="mt-3 font-display text-3xl font-bold leading-tight text-heading md:text-4xl">In our travellers’ words.</h2>
            <p className="mt-3 text-muted-foreground">First summits, solo trips and weekends worth remembering. Fifteen favourite stories from our Google review collection.</p>
          </div>
          <a href={reviews.sourceUrl} target="_blank" rel="noreferrer" className="flex shrink-0 items-center gap-4 self-start rounded-2xl border border-border bg-surface px-5 py-4 shadow-paper">
            <span className="font-display text-4xl font-bold text-heading">{reviews.average.toFixed(1)}<span className="text-base text-muted-foreground">/5</span></span>
            <span className="text-xs leading-5"><span className="block font-bold">Google reviews <ArrowUpRight className="inline size-3" aria-hidden /></span><span className="text-muted-foreground">Average of {reviews.count} collected reviews</span></span>
          </a>
        </div>
        <div id="review-cards" className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {reviews.reviews.slice(start, start + pageSize).map(review => <ReviewCard key={review.id} review={review} />)}
        </div>
        <div className="mt-7 flex items-center justify-between gap-3">
          <p className="text-sm text-muted-foreground" aria-live="polite" aria-atomic="true">Reviews {start + 1}–{Math.min(start + pageSize, reviews.reviews.length)} of {reviews.reviews.length}</p>
          <div className="flex gap-2">
            <button type="button" aria-label="Previous reviews" aria-controls="review-cards" disabled={page === 0} onClick={() => setPage(p => p - 1)} className="grid size-11 place-items-center rounded-full border border-border bg-surface text-heading transition hover:bg-surface-sunken disabled:cursor-not-allowed disabled:opacity-35"><ArrowLeft className="size-5" aria-hidden /></button>
            <button type="button" aria-label="Next reviews" aria-controls="review-cards" disabled={page >= pages - 1} onClick={() => setPage(p => p + 1)} className="grid size-11 place-items-center rounded-full border border-border bg-surface text-heading transition hover:bg-surface-sunken disabled:cursor-not-allowed disabled:opacity-35"><ArrowRight className="size-5" aria-hidden /></button>
          </div>
        </div>
        <p className="mt-5 max-w-3xl text-xs leading-relaxed text-muted-foreground">Selected from {reviews.count} written reviews dated {formatDate(reviews.fromDate, { month: 'short', year: 'numeric' })}–{formatDate(reviews.toDate, { month: 'short', year: 'numeric' })}. The collection average is not a live Google rating. Review wording is unchanged; attached photos are omitted.</p>
        <a href="/reviews" className="mt-5 inline-flex min-h-11 items-center gap-2 font-semibold text-heading underline">Browse all {reviews.count} written reviews <ArrowUpRight className="size-4" aria-hidden /></a>
      </div>
    </section>
  )
}
