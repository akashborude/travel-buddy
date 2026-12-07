import { ArrowRight, MessageCircle, Mountain } from 'lucide-react'
import { Link } from 'react-router'
import { Seo } from '@/components/seo/Seo'
import { TeamProfiles } from '@/components/about/TeamProfiles'
import { WhyTravelBuddy } from '@/components/about/WhyTravelBuddy'
import { buttonClass } from '@/components/ui/Button'
import { useApi } from '@/hooks/useApi'
import { useConfig, whatsappLink } from '@/store/config'
import type { TrekSummary } from '@/lib/types'

export default function About() {
  const treks = useApi<TrekSummary[]>('/treks')
  const config = useConfig()
  return (
    <>
      <Seo
        title="About TravelBuddy | Pune Trek Leaders & Sahyadri Trips"
        description="Meet TravelBuddy Tours & Treks: a Pune-based outdoor community bringing people together for thoughtful, well-planned Sahyadri treks and getaways."
        path="/about"
      />
      <section className="border-b border-border bg-surface-sunken/40">
        <div className="mx-auto max-w-6xl px-4 py-16 md:py-24">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">About TravelBuddy Tours & Treks</p>
          <div className="mt-5 grid gap-8 md:grid-cols-[1.2fr_1fr] md:items-end">
            <h1 className="max-w-2xl font-display text-4xl font-bold leading-tight text-heading sm:text-5xl md:text-6xl">A little adventure.<br />A lot of good company.</h1>
            <div className="space-y-4 text-lg leading-relaxed text-muted-foreground">
              <p>We bring people together for treks and getaways around Pune, across the Sahyadris and beyond.</p>
              <p>For us, a weekend away is as much about the people beside you as the place you’re heading.</p>
            </div>
          </div>
          <Link to="/treks" className={buttonClass('cta', 'lg', 'mt-8')}>Find your next adventure <ArrowRight className="size-4" aria-hidden /></Link>
        </div>
      </section>
      <WhyTravelBuddy treks={treks.data ?? []} showAboutLink={false} />
      <section id="team" aria-labelledby="team-heading" className="mx-auto max-w-6xl scroll-mt-20 px-4 pb-8">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">The people behind the journeys</p>
        <h2 id="team-heading" className="mt-3 font-display text-3xl font-bold text-heading md:text-4xl">Meet your TravelBuddies.</h2>
        <p className="mt-3 text-muted-foreground">Get to know our owner and the team out on the trail.</p>
      </section>
      <TeamProfiles />
      <div className="h-16" />
      <section className="mx-auto max-w-6xl px-4 pb-16">
        <div className="grid gap-8 rounded-2xl border border-border bg-surface p-6 shadow-paper md:grid-cols-[0.8fr_1.2fr] md:p-10">
          <div><Mountain className="mb-4 size-9 text-heading" aria-hidden /><p className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">Our kind of weekend</p><h2 className="mt-3 font-display text-3xl font-bold text-heading">A trail. A shared laugh.<br />A story to take home.</h2></div>
          <div className="space-y-4 leading-relaxed text-muted-foreground">
            <p>Some days call for a misty forest. Others, a hill fort at sunrise or a quiet stretch of coast. TravelBuddy is a way to make those days happen, whether you join with friends or arrive ready to meet new ones.</p>
            <p>Our travellers’ stories describe what matters to them: supportive trek leaders, a welcoming group and the small moments between the start and the summit. That is the experience we want every trip to make room for.</p>
            <Link to="/#reviews" className="inline-flex min-h-11 items-center gap-2 font-semibold text-heading underline underline-offset-4">Read our travellers’ stories <ArrowRight className="size-4" aria-hidden /></Link>
          </div>
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-4 pb-16">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">From “someday” to this weekend</p>
        <h2 className="mt-3 font-display text-3xl font-bold text-heading">Your next story starts here.</h2>
        <ol className="mt-8 grid gap-6 md:grid-cols-3">
          {[
            ['Find your kind of outdoors', 'Browse treks and trips by mood. Check the difficulty, itinerary and inclusions before choosing.'],
            ['Pick a date, bring your questions', 'Choose an available batch. Message us if you need help deciding or preparing for the route.'],
            ['Pack for the trail', 'Follow your trip’s meeting and packing details. Bring your curiosity; the group brings the company.'],
          ].map(([title, body], index) => <li key={title} className="border-t border-border pt-5"><span className="font-script text-3xl text-heading">0{index + 1}</span><h3 className="mt-3 font-bold">{title}</h3><p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p></li>)}
        </ol>
      </section>
      <section className="mx-auto max-w-6xl px-4 pb-16">
        <div className="rounded-2xl border border-border bg-surface-sunken p-7 text-center md:p-12">
          <p className="font-script text-3xl font-bold text-heading">Your first trek? You’re in good company.</p>
          <p className="mx-auto mt-3 max-w-lg leading-relaxed text-muted-foreground">Tell us what you have in mind. We can help you choose an outing and understand what to expect.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3"><Link to="/treks" className={buttonClass('cta', 'lg')}>Explore treks <ArrowRight className="size-4" aria-hidden /></Link><a href={whatsappLink(config.business_phone, 'Hi TravelBuddy! I would like help choosing a trek.')} target="_blank" rel="noreferrer" className={buttonClass('outline', 'lg')}><MessageCircle className="size-4" aria-hidden />Talk to our team</a></div>
        </div>
      </section>
    </>
  )
}
