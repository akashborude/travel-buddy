import { ArrowLeft, ArrowRight } from 'lucide-react'
import { Link } from 'react-router'
import { Seo } from '@/components/seo/Seo'
import { buttonClass } from '@/components/ui/Button'
import { TeamProfiles } from '@/components/about/TeamProfiles'

export default function Team() {
  return (
    <>
      <Seo
        title="Meet the TravelBuddy Trek Team | Pune"
        description="Meet the people who plan and lead TravelBuddy treks and outdoor trips around Pune and across the Sahyadri."
        path="/team"
      />
      <section className="mx-auto max-w-6xl px-4 pb-10 pt-10 md:pt-16">
        <Link to="/about" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-heading"><ArrowLeft className="size-4" aria-hidden />About TravelBuddy</Link>
        <p className="mt-6 text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">The people behind the journeys</p>
        <h1 className="mt-3 max-w-3xl font-display text-4xl font-bold leading-tight text-heading md:text-6xl">Good trails.<br />Even better company.</h1>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-muted-foreground">Meet the TravelBuddy team. The faces behind the plans, the shared adventures and the stories you take home.</p>
      </section>
      <TeamProfiles />
      <section className="mx-auto max-w-6xl px-4 py-16 text-center"><h2 className="font-script text-3xl font-bold text-heading">See you on the next adventure.</h2><Link to="/treks" className={buttonClass('cta', 'lg', 'mt-6')}>Explore upcoming treks <ArrowRight className="size-4" aria-hidden /></Link></section>
    </>
  )
}
