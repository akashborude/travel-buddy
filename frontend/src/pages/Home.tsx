import { useMemo } from 'react'
import { WhyTravelBuddy } from '@/components/about/WhyTravelBuddy'
import { GoogleReviews } from '@/components/reviews/GoogleReviews'
import { Seo } from '@/components/seo/Seo'
import googleReviews from '@/data/googleReviews.json'
import { ArrowRight, CalendarCheck, Camera, Mountain, Star, Users } from 'lucide-react'
import { motion } from 'motion/react'
import { Link } from 'react-router'
import { MountainArt, Polaroid, ScriptHeading } from '@/components/journal/Journal'
import { PastBatchCard, TrekCard } from '@/components/trek/TrekCard'
import { TrailMap } from '@/components/trek/TrailMap'
import { buttonClass } from '@/components/ui/Button'
import { ErrorState, PageLoader } from '@/components/ui/Feedback'
import { useApi } from '@/hooks/useApi'
import { MOODS } from '@/lib/constants'
import { img } from '@/lib/format'
import { useTheme } from '@/lib/theme'
import type { BatchWithTrek, Experience, PublicStats, TrekSummary } from '@/lib/types'

const reveal = { initial: { opacity: 0, y: 16 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, amount: 0.2 }, transition: { duration: 0.45 } }

export default function Home() {
  const treks = useApi<TrekSummary[]>('/treks')
  const past = useApi<BatchWithTrek[]>('/batches?when=past&limit=8')
  const stats = useApi<PublicStats>('/stats')
  const stories = useApi<Experience[]>('/experiences?limit=6')
  const { theme } = useTheme()
  const structuredData = useMemo(() => {
    const siteUrl = window.location.origin
    return {
      '@context': 'https://schema.org',
      '@graph': [
        { '@type': 'Organization', '@id': `${siteUrl}/#organization`, name: 'TravelBuddy Tours & Treks', url: `${siteUrl}/` },
        { '@type': 'WebSite', '@id': `${siteUrl}/#website`, name: 'TravelBuddy Tours & Treks', url: `${siteUrl}/`, publisher: { '@id': `${siteUrl}/#organization` } },
      ],
    }
  }, [])

  const upcoming = (treks.data ?? []).filter((t) => t.next_batch).sort((a, b) => (a.next_batch?.start_date ?? '').localeCompare(b.next_batch?.start_date ?? ''))

  return (
    <>
      <Seo
        title="Sahyadri Treks Around Pune | TravelBuddy Tours & Treks"
        description="Join friendly one-day and weekend treks around Pune in the Sahyadri. Explore waterfalls, forts and camps, check upcoming dates and book your place."
        path="/"
        jsonLd={structuredData}
      />
      <section className="relative overflow-hidden">
        <div className="absolute inset-0 -z-10 opacity-60 dark:opacity-40">
          <MountainArt seed={theme === 'dark' ? 4 : 1} className="dark:brightness-50" />
        </div>
        <div className="absolute inset-0 -z-10 bg-linear-to-b from-background/30 via-background/70 to-background" />
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 md:grid-cols-[1.2fr_1fr] md:py-20">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">Treks around Pune · Waterfalls · Forts</p>
            <h1 className="font-script text-hero font-bold text-heading">{theme === 'dark' ? 'Same Mountains, Different You' : 'Sahyadri is Calling'}</h1>
            <p className="mt-5 max-w-md text-lg text-muted-foreground">One-day and weekend treks with great people, safe leaders and memories that last. No sign-up - just pick a date and pack your bag.</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link to="/treks" className={buttonClass('cta', 'lg')}>
                Explore Treks <ArrowRight className="size-4" aria-hidden />
              </Link>
              <Link to="/gallery" className={buttonClass('outline', 'lg')}>
                See the photo wall
              </Link>
            </div>
          </motion.div>
          <div className="relative hidden h-80 md:block" aria-hidden>
            {(treks.data ?? []).slice(0, 3).map((t, i) => (
              <motion.div key={t.id} className="absolute w-56" style={{ left: `${i * 22}%`, top: `${i * 14}%` }} initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 + i * 0.12 }}>
                <Polaroid seed={t.id + i} caption={t.title}>
                  <div className="aspect-[4/3]">{t.cover_url ? <img src={img(t.cover_url, 500)} alt="" className="size-full object-cover" /> : <MountainArt seed={t.id} />}</div>
                </Polaroid>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto -mt-4 max-w-6xl px-4">
        <div className="grid grid-cols-2 gap-3 rounded-xl border border-border bg-surface p-4 shadow-paper md:grid-cols-4 md:p-6">
          {[
            { icon: Users, value: stats.data ? `${stats.data.happy_travellers}+` : '—', label: 'Happy travellers' },
            { icon: Star, value: `${googleReviews.average.toFixed(1)} / 5`, label: `${googleReviews.count} collected Google reviews` },
            { icon: Mountain, value: stats.data ? `${stats.data.treks}+` : '—', label: 'Treks around Pune' },
            { icon: CalendarCheck, value: stats.data ? `${stats.data.batches_completed}+` : '—', label: 'Batches completed' },
          ].map((s) => (
            <div key={s.label} className="flex items-center gap-3">
              <s.icon className="size-8 shrink-0 text-heading" aria-hidden />
              <div>
                <p className="font-display text-2xl font-bold tabular">{s.value}</p>
                <p className="text-xs text-muted-foreground">{s.label}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <motion.section {...reveal} className="mx-auto max-w-6xl px-4 pt-14">
        <ScriptHeading className="text-3xl">What's your mood?</ScriptHeading>
        <div className="scrollbar-none mt-4 flex gap-3 overflow-x-auto pb-2">
          {MOODS.map((m) => (
            <Link key={m.label} to={`/treks?category=${m.category ?? ''}`} className="shrink-0 rounded-full border border-border bg-surface px-5 py-3 font-script text-xl shadow-paper transition hover:-translate-y-0.5 hover:border-primary">
              <span aria-hidden>{m.emoji}</span> {m.label}
            </Link>
          ))}
        </div>
      </motion.section>

      {upcoming.some(t => t.next_batch?.is_this_weekend) && (
        <section className="mx-auto max-w-6xl px-4 pt-14">
          <ScriptHeading className="text-3xl md:text-4xl">This weekend</ScriptHeading>
          <div className="mt-6 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {upcoming.filter(t => t.next_batch?.is_this_weekend).map(t => <TrekCard key={t.id} trek={t} />)}
          </div>
        </section>
      )}
      <motion.section {...reveal} className="mx-auto max-w-6xl px-4 pt-14">
        <div className="flex items-end justify-between">
          <ScriptHeading className="text-3xl md:text-4xl">Upcoming Treks</ScriptHeading>
          <Link to="/treks" className="text-sm font-semibold text-heading underline">
            View all
          </Link>
        </div>
        <div className="mt-6">
          {treks.loading && !treks.data ? (
            <PageLoader />
          ) : treks.error && !treks.data ? (
            <ErrorState message={treks.error} onRetry={treks.reload} />
          ) : upcoming.length === 0 ? (
            <p className="text-muted-foreground">New batches are being planned. Follow us on Instagram or WhatsApp us!</p>
          ) : (
            <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
              {upcoming.slice(0, 6).map((t) => (
                <TrekCard key={t.id} trek={t} />
              ))}
            </div>
          )}
        </div>
      </motion.section>

      <WhyTravelBuddy treks={treks.data ?? []} />

      {treks.data && treks.data.length > 0 && (
        <motion.section {...reveal} className="mx-auto max-w-6xl px-4 pt-16">
          <ScriptHeading className="text-3xl md:text-4xl">Explore Treks on the Map</ScriptHeading>
          <p className="mt-2 text-sm text-muted-foreground">Tap a pin to peek at the trek.</p>
          <TrailMap treks={treks.data} className="mt-5 h-[420px] md:h-[520px]" />
        </motion.section>
      )}

      {past.data && past.data.length > 0 && (
        <motion.section {...reveal} className="mx-auto max-w-6xl px-4 pt-16">
          <div className="flex items-end justify-between">
            <ScriptHeading className="text-3xl md:text-4xl">Past Treks, Real Stories</ScriptHeading>
            <Link to="/past-trips" className="text-sm font-semibold text-heading underline">
              All stories
            </Link>
          </div>
          <div className="mt-8 grid grid-cols-2 gap-6 md:grid-cols-4">
            {past.data.slice(0, 4).map((b) => (
              <PastBatchCard key={b.id} batch={b} />
            ))}
          </div>
          {stats.data && stats.data.photos > 0 && (
            <p className="mt-6 text-center">
              <Link to="/gallery" className={buttonClass('outline', 'md')}>
                <Camera className="size-4" aria-hidden /> See all {stats.data.photos} photos
              </Link>
            </p>
          )}
        </motion.section>
      )}

      <div className="pt-16"><GoogleReviews /></div>

      {stories.data && stories.data.length > 0 && (
        <motion.section {...reveal} className="mx-auto max-w-6xl px-4 py-16">
          <ScriptHeading className="text-3xl md:text-4xl">From the trail diary</ScriptHeading>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {stories.data.slice(0, 3).map((e) => (
              <blockquote key={e.id} className="rounded-lg border border-border bg-surface p-5 shadow-paper">
                <p className="text-warning" aria-label={`${e.rating} out of 5 stars`}>
                  {'★'.repeat(e.rating)}
                </p>
                <p className="mt-2 font-script text-xl leading-snug">“{e.body}”</p>
                <footer className="mt-3 text-sm font-semibold text-muted-foreground">— {e.name}</footer>
              </blockquote>
            ))}
          </div>
        </motion.section>
      )}
      <div className="h-10" />
    </>
  )
}
