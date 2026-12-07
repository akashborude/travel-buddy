import { TrekGallery } from '@/components/trek/TrekGallery'
import { GroupOffers } from '@/components/trek/GroupOffers'
import { HurryBadge } from '@/components/trek/HurryBadge'
import { Seo } from '@/components/seo/Seo'
import { Check, ChevronLeft, Clock, MapPin, MessageCircle, Mountain, Star, X } from 'lucide-react'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { toast } from 'sonner'
import { PaperCard, ScriptHeading } from '@/components/journal/Journal'
import { ElevationProfile } from '@/components/trek/ElevationProfile'
import { BatchPicker, CategoryChip, DifficultyChip, PaxStepper, Price } from '@/components/trek/TrekBits'
import { PastBatchCard } from '@/components/trek/TrekCard'
import { Button } from '@/components/ui/Button'
import { SelectInput, TextArea, TextInput } from '@/components/ui/Field'
import { ErrorState, PageLoader } from '@/components/ui/Feedback'
import { useApi } from '@/hooks/useApi'
import { api, errorMessage } from '@/lib/api'
import { formatDateRange, formatINR } from '@/lib/format'
import type { BatchPublic, TrekDetail as Trek } from '@/lib/types'
import { useCart } from '@/store/cart'
import { useConfig, whatsappLink } from '@/store/config'
import coverCredits from '@/data/trekCoverCredits.json'
import NotFound from './NotFound'

export default function TrekDetail() {
  const { slug = '' } = useParams()
  const { data: trek, error, loading, reload } = useApi<Trek>(`/treks/${encodeURIComponent(slug)}`, { cacheable: false })
  const [batch, setBatch] = useState<BatchPublic | null>(null)
  const [pax, setPax] = useState(1)
  const cart = useCart()
  const config = useConfig()
  const navigate = useNavigate()

  useEffect(() => {
    if (trek) {
      setBatch(trek.upcoming.find((b) => b.seats_left > 0) ?? null)
      setPax(1)
    }
  }, [trek])

  if (loading && !trek) return <PageLoader />
  if (error && !trek) {
    if (error.toLowerCase().includes('not found')) return <NotFound />
    return (
      <div className="px-4 py-16">
        <ErrorState message={error} onRetry={reload} />
      </div>
    )
  }
  if (!trek) return null

  const maxPax = Math.min(batch?.seats_left ?? 1, config.max_pax_per_booking)
  const total = (batch?.price ?? 0) * pax
  const photos = [trek.cover_url, ...trek.gallery.filter((m) => m.kind === 'image').map((m) => m.url)].filter(Boolean)
  const coverCredit = coverCredits.find((credit) => credit.url === trek.cover_url)
  const seoDescription = trek.description.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 155)
  const metaDescription = seoDescription || `${trek.title}: explore route details, difficulty, upcoming dates and booking information for this TravelBuddy Sahyadri trip.`
  const siteUrl = window.location.origin
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'TouristTrip',
    name: trek.title,
    description: metaDescription,
    url: `${siteUrl}/treks/${encodeURIComponent(trek.slug)}`,
    image: trek.cover_url || undefined,
    touristType: 'Outdoor adventure travellers',
    provider: { '@type': 'Organization', name: 'TravelBuddy Tours & Treks', url: `${siteUrl}/` },
  }

  const pack = (goToCheckout: boolean) => {
    if (!batch) return
    cart.add({
      batchId: batch.id, trekSlug: trek.slug, trekTitle: trek.title, startDate: batch.start_date, endDate: batch.end_date,
      price: batch.price, pax, maxPax, coverUrl: trek.cover_url, pickupPoints: batch.pickup_points,
    })
    if (goToCheckout) navigate('/checkout')
    else {
      toast.success(`Packed! ${pax} ${pax === 1 ? 'person' : 'people'} · ${trek.title}`, { description: formatDateRange(batch.start_date, batch.end_date) })
      cart.setOpen(true)
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 md:py-10">
      <Seo
        title={`${trek.title} Trek Near Pune | Dates, Difficulty & Price | TravelBuddy`}
        description={metaDescription}
        path={`/treks/${encodeURIComponent(trek.slug)}`}
        image={trek.cover_url || undefined}
        jsonLd={structuredData}
      />
      <Link to="/treks" className="inline-flex items-center gap-1 text-sm font-semibold text-muted-foreground hover:text-heading">
        <ChevronLeft className="size-4" aria-hidden /> All treks
      </Link>

      <div className="mt-4 grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="min-w-0 space-y-8">
          <div className="space-y-2">
            <TrekGallery key={trek.id} photos={photos} title={trek.title} seed={trek.id} />
            {coverCredit && (
              <details className="text-xs leading-relaxed text-muted-foreground">
                <summary className="w-fit cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:outline-ring">Cover photo credits</summary>
                <p className="mt-2">
                  <a href={coverCredit.sourceUrl} target="_blank" rel="noreferrer" className="underline">{coverCredit.title} by {coverCredit.author}</a>
                  {' · '}<a href={coverCredit.licenseUrl} target="_blank" rel="noreferrer" className="underline">{coverCredit.license}</a>
                  {'. '}{coverCredit.changes}
                </p>
              </details>
            )}
          </div>

          <header className="space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <CategoryChip category={trek.category} />
              <DifficultyChip difficulty={trek.difficulty} />
              {trek.rating_avg !== null && (
                <span className="inline-flex items-center gap-1 text-sm font-semibold">
                  <Star className="size-4 fill-current text-warning" aria-hidden /> {trek.rating_avg} ({trek.rating_count})
                </span>
              )}
            </div>
            <h1 className="font-display text-display font-bold">{trek.title}</h1>
            {trek.tagline && <p className="font-script text-2xl text-heading">{trek.tagline}</p>}
            <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <MapPin className="size-4" aria-hidden /> {trek.region}
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="size-4" aria-hidden /> {trek.duration_label}
              </span>
              {trek.max_altitude_m && (
                <span className="inline-flex items-center gap-1">
                  <Mountain className="size-4" aria-hidden /> {trek.max_altitude_m} m
                </span>
              )}
            </div>
          </header>

          {trek.description && <p className="whitespace-pre-line text-lg leading-relaxed">{trek.description}</p>}

          {trek.highlights.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {trek.highlights.map((h) => (
                <span key={h} className="rounded-full border border-border bg-surface px-3 py-1 text-sm font-semibold">
                  ✦ {h}
                </span>
              ))}
            </div>
          )}

          {trek.itinerary.length > 1 && (
            <section>
              <ScriptHeading className="mb-4 text-3xl">The Trail</ScriptHeading>
              <ElevationProfile stops={trek.itinerary} />
              <ol className="mt-4 space-y-3">
                {trek.itinerary.map((s, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-xs font-bold text-primary-foreground">{i + 1}</span>
                    <div>
                      <p className="font-semibold">
                        {s.label} {s.time && <span className="text-sm font-normal text-muted-foreground">· {s.time}</span>}
                      </p>
                      {s.note && <p className="text-sm text-muted-foreground">{s.note}</p>}
                    </div>
                  </li>
                ))}
              </ol>
            </section>
          )}

          <div className="grid gap-4 md:grid-cols-3">
            <ListCard title="Included" items={trek.inclusions} icon="check" />
            <ListCard title="Not included" items={trek.exclusions} icon="x" />
            <ListCard title="Things to carry" items={trek.things_to_carry} icon="check" />
          </div>

          {trek.past.length > 0 && (
            <section>
              <ScriptHeading className="mb-6 text-3xl">Past batches</ScriptHeading>
              <div className="grid grid-cols-2 gap-6 md:grid-cols-3">
                {trek.past.slice(0, 6).map((b) => (
                  <PastBatchCard key={b.id} batch={{ ...b, trek: { id: trek.id, slug: trek.slug, title: trek.title, category: trek.category, difficulty: trek.difficulty, duration_label: trek.duration_label, cover_url: trek.cover_url } }} />
                ))}
              </div>
            </section>
          )}

          <section>
            <ScriptHeading className="mb-4 text-3xl">Trail diary</ScriptHeading>
            {trek.experiences.length === 0 ? (
              <p className="text-muted-foreground">No stories yet. Been on this trek? Be the first to write one!</p>
            ) : (
              <div className="space-y-3">
                {trek.experiences.map((e) => (
                  <blockquote key={e.id} className="rounded-lg border border-border bg-surface p-4">
                    <p className="text-warning">{'★'.repeat(e.rating)}</p>
                    <p className="mt-1 font-script text-lg">“{e.body}”</p>
                    <footer className="mt-2 text-sm font-semibold text-muted-foreground">— {e.name}</footer>
                  </blockquote>
                ))}
              </div>
            )}
            <ExperienceForm trekId={trek.id} batches={trek.past} />
          </section>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start" id="book">
          <PaperCard className="space-y-5 p-5">
            <Price amount={batch?.price ?? trek.base_price} />
            {trek.upcoming.length === 0 ? (
              <div className="space-y-3">
                <p className="font-script text-xl text-heading">New dates coming soon!</p>
                <a className="flex h-11 items-center justify-center gap-2 rounded-md bg-whatsapp font-semibold text-white" href={whatsappLink(config.business_phone, `Hi! When is the next batch of ${trek.title}?`)} target="_blank" rel="noreferrer">
                  <MessageCircle className="size-4" aria-hidden /> Ask on WhatsApp
                </a>
              </div>
            ) : (
              <>
                <div>
                  <p className="mb-2 text-sm font-semibold">Select batch date</p>
                  {batch?.is_this_weekend && <HurryBadge seatsLeft={batch.seats_left} />}
                  <GroupOffers slug={trek.slug} pax={pax} unitPrice={batch?.price ?? trek.base_price} />
                  <BatchPicker
                    batches={trek.upcoming}
                    selectedId={batch?.id ?? null}
                    onSelect={(b) => {
                      setBatch(b)
                      setPax((p) => Math.max(1, Math.min(p, b.seats_left, config.max_pax_per_booking)))
                    }}
                  />
                </div>
                {batch && (
                  <>
                    <div className="flex items-center justify-between">
                      <p className="text-sm font-semibold">Number of people</p>
                      <PaxStepper value={pax} max={maxPax} onChange={(v) => setPax(Math.max(1, Math.min(v, maxPax)))} />
                    </div>
                    {batch.pickup_points.length > 0 && <p className="text-xs text-muted-foreground">Pickup: {batch.pickup_points.join(' · ')}</p>}
                    <div className="flex items-center justify-between border-t border-dashed border-border pt-4">
                      <span className="text-sm text-muted-foreground">Total</span>
                      <span className="font-display text-2xl font-bold tabular">{formatINR(total)}</span>
                    </div>
                    <div className="grid gap-2">
                      <Button variant="cta" size="lg" onClick={() => pack(true)}>
                        Book Now
                      </Button>
                      <Button variant="outline" onClick={() => pack(false)}>
                        Pack it (add to backpack)
                      </Button>
                    </div>
                  </>
                )}
                {!batch && <p className="text-sm font-semibold text-danger">All upcoming batches are full.</p>}
              </>
            )}
          </PaperCard>
        </aside>
      </div>

      {batch && (
        <div className="fixed inset-x-0 bottom-[calc(57px+env(safe-area-inset-bottom))] z-30 border-t border-border bg-surface/95 px-4 py-3 backdrop-blur lg:hidden">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="font-display text-xl font-bold tabular">{formatINR(batch.price)}</p>
              <p className="text-xs text-muted-foreground">per person</p>
            </div>
            <a href="#book" className="flex h-11 items-center rounded-md bg-cta px-6 font-bold text-cta-foreground">
              Pack it
            </a>
          </div>
        </div>
      )}
    </div>
  )
}

function ListCard({ title, items, icon }: { title: string; items: string[]; icon: 'check' | 'x' }) {
  if (items.length === 0) return null
  const Icon = icon === 'check' ? Check : X
  return (
    <PaperCard className="p-4">
      <h3 className="mb-2 font-display font-bold">{title}</h3>
      <ul className="space-y-1.5 text-sm">
        {items.map((i) => (
          <li key={i} className="flex gap-2">
            <Icon className={`mt-0.5 size-4 shrink-0 ${icon === 'check' ? 'text-success' : 'text-danger'}`} aria-hidden /> {i}
          </li>
        ))}
      </ul>
    </PaperCard>
  )
}

function ExperienceForm({ trekId, batches }: { trekId: number; batches: BatchPublic[] }) {
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [rating, setRating] = useState(5)
  const [body, setBody] = useState('')
  const [batchId, setBatchId] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      await api.post('/experiences', { trek_id: trekId, batch_id: batchId ? Number(batchId) : null, name, rating, body })
      toast.success('Thank you! Your story will appear after a quick review.')
      setOpen(false)
      setName('')
      setBody('')
    } catch (err) {
      toast.error(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  if (!open)
    return (
      <Button variant="outline" className="mt-4" onClick={() => setOpen(true)}>
        ✍️ Write your experience
      </Button>
    )

  return (
    <form onSubmit={submit} className="mt-4 space-y-3 rounded-lg border border-border bg-surface p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <TextInput label="Your name" required minLength={2} maxLength={120} value={name} onChange={(e) => setName(e.target.value)} />
        <SelectInput label="Which batch?" value={batchId} onChange={(e) => setBatchId(e.target.value)}>
          <option value="">I don't remember</option>
          {batches.map((b) => (
            <option key={b.id} value={b.id}>
              {formatDateRange(b.start_date, b.end_date)}
            </option>
          ))}
        </SelectInput>
      </div>
      <fieldset>
        <legend className="mb-1 text-sm font-semibold">Rating</legend>
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <button key={n} type="button" onClick={() => setRating(n)} aria-label={`${n} star`} aria-pressed={rating === n} className={`text-2xl ${n <= rating ? 'text-warning' : 'text-border'}`}>
              ★
            </button>
          ))}
        </div>
      </fieldset>
      <TextArea label="Your story" required minLength={10} maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} placeholder="What made this trek special?" />
      <div className="flex gap-2">
        <Button type="submit" loading={busy}>
          Submit story
        </Button>
        <Button variant="ghost" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  )
}
