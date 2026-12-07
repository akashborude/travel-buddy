import { ArrowUpRight, Compass, HeartHandshake, Leaf, Users } from 'lucide-react'
import { Link } from 'react-router'
import { CoverImage } from '@/components/journal/Journal'
import { img } from '@/lib/format'
import type { TrekSummary } from '@/lib/types'

const reasons = [
  { icon: Compass, title: 'A plan you can picture', body: 'Routes, dates, difficulty and inclusions in one place. Choose the outing that feels right for you.' },
  { icon: Users, title: 'Come solo. Find your people.', body: 'First trek or fiftieth, there is room for another story in the group.' },
  { icon: HeartHandshake, title: 'A team you can talk to', body: 'Questions about the trail or what to pack? Reach us before you book and head out prepared.' },
  { icon: Leaf, title: 'Closer to the outdoors', body: 'Forest walks, hill forts and coastal escapes. Make space for a different kind of weekend.' },
]

export function WhyTravelBuddy({ treks = [], showAboutLink = true }: { treks?: TrekSummary[]; showAboutLink?: boolean }) {
  const pictures = treks.filter(trek => trek.cover_url).slice(0, 3)
  return (
    <section aria-labelledby="why-travelbuddy" className="mx-auto max-w-6xl px-4 py-16 md:py-24">
      <div className="grid items-center gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
        <div className="relative grid grid-cols-2 gap-3 pb-7 sm:gap-4">
          {[0, 1, 2].map((index) => {
            const trek = pictures[index]
            return (
              <figure key={index} className={`overflow-hidden rounded-2xl border border-border bg-surface shadow-paper ${index === 0 ? 'row-span-2 mt-8' : ''}`}>
                <div className={index === 0 ? 'h-64 sm:h-96' : 'h-32 sm:h-44'}>
                  <CoverImage url={trek ? img(trek.cover_url, 700) : ''} alt={trek?.title ?? ''} seed={index + 701} />
                </div>
                <figcaption className="px-3 py-2 font-script text-sm text-heading sm:text-base">{trek?.title ?? ['Take the scenic route', 'A breath of fresh air', 'A weekend to remember'][index]}</figcaption>
              </figure>
            )
          })}
          <p className="absolute bottom-0 left-6 -rotate-3 rounded-lg border border-border bg-surface-raised px-5 py-3 font-script text-xl text-heading shadow-paper">Less routine. More memories.</p>
        </div>
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">The TravelBuddy way</p>
          <h2 id="why-travelbuddy" className="mt-3 font-display text-4xl font-bold leading-tight text-heading md:text-5xl">Why TravelBuddy?</h2>
          <p className="mt-4 max-w-xl text-lg leading-relaxed text-muted-foreground">The places bring us out.<br className="hidden sm:block" /> The people bring us back.</p>
          <p className="mt-4 leading-relaxed text-muted-foreground">Leave the everyday behind for a little while. Explore the Sahyadris and beyond with a group to share the climb, the chai breaks and the view.</p>
          <div className="mt-7 grid gap-6 sm:grid-cols-2">
            {reasons.map(({ icon: Icon, title, body }) => (
              <div key={title}>
                <span className="mb-3 inline-flex size-10 items-center justify-center rounded-xl bg-surface-sunken text-heading"><Icon className="size-5" aria-hidden /></span>
                <h3 className="text-sm font-bold">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>
              </div>
            ))}
          </div>
          {showAboutLink && <Link to="/about" className="mt-8 inline-flex min-h-11 items-center gap-2 font-semibold text-heading underline underline-offset-4">Get to know TravelBuddy <ArrowUpRight className="size-4" aria-hidden /></Link>}
        </div>
      </div>
    </section>
  )
}
