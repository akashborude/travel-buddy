import { Instagram, Linkedin, Mail, Mountain, Phone, UserRound } from 'lucide-react'
import { useState } from 'react'
import { owner, trekLeaders, type TeamMember } from '@/data/team'

function socialUrl(value: string) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' ? url.href : null
  } catch { return null }
}

export function MemberDetails({ member }: { member: TeamMember }) {
  const linkedin = socialUrl(member.linkedin)
  const instagram = socialUrl(member.instagram)
  return (
    <div className="space-y-4">
      {member.age !== null && <p className="text-sm text-muted-foreground">Age {member.age}</p>}
      {member.bio && <p className="whitespace-pre-line break-words text-sm leading-relaxed text-muted-foreground">{member.bio}</p>}
      {(member.contact || member.email || linkedin || instagram) && <div className="flex flex-col items-start gap-1 border-t border-border pt-3 text-sm">
        {member.contact && <a className="inline-flex min-h-11 max-w-full items-center gap-2 text-heading underline underline-offset-4" href={`tel:${member.contact.replace(/[^+\d]/g, '')}`}><Phone className="size-4 shrink-0" aria-hidden /><span className="break-all">{member.contact}</span></a>}
        {member.email && <a className="inline-flex min-h-11 max-w-full items-center gap-2 text-heading underline underline-offset-4" href={`mailto:${member.email}`}><Mail className="size-4 shrink-0" aria-hidden /><span className="break-all">{member.email}</span></a>}
        <div className="flex flex-wrap gap-4">
          {linkedin && <a href={linkedin} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 text-heading underline underline-offset-4"><Linkedin className="size-4" aria-hidden />LinkedIn<span className="sr-only"> for {member.name || member.role} (opens a new tab)</span></a>}
          {instagram && <a href={instagram} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 text-heading underline underline-offset-4"><Instagram className="size-4" aria-hidden />Instagram<span className="sr-only"> for {member.name || member.role} (opens a new tab)</span></a>}
        </div>
      </div>}
    </div>
  )
}

function Portrait({ member, featured = false }: { member: TeamMember; featured?: boolean }) {
  const [failed, setFailed] = useState(false)
  return <div className={`relative overflow-hidden bg-surface-sunken ${featured ? 'aspect-[4/5]' : 'aspect-[4/3]'}`}>
    {member.photo && !failed ? <img src={member.photo} alt={member.name || member.role} loading={featured ? 'eager' : 'lazy'} decoding="async" onError={() => setFailed(true)} className="size-full object-cover object-top" /> : <div className="flex h-full flex-col items-center justify-center gap-4 text-heading/60"><div className="grid size-20 place-items-center rounded-full border border-border bg-surface"><UserRound className="size-9" strokeWidth={1.25} aria-hidden /></div><span className="text-xs uppercase tracking-[0.2em]">{member.name ? 'TravelBuddy team' : 'Meet your leader soon'}</span><Mountain className="absolute -bottom-5 -right-2 size-32 opacity-10" aria-hidden /></div>}
  </div>
}

export function TeamProfiles() {
  return (
    <>
      <section aria-labelledby="owner-heading" className="mx-auto max-w-6xl px-4 pb-16">
        <div className="grid overflow-hidden rounded-2xl border border-border bg-surface shadow-paper md:grid-cols-[0.85fr_1.15fr]">
          <Portrait member={owner} featured />
          <div className="flex flex-col justify-center p-6 sm:p-10 lg:p-14">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">Meet the owner</p>
            <h2 id="owner-heading" className="mt-4 font-display text-3xl font-bold text-heading md:text-4xl">{owner.name || 'The face behind TravelBuddy'}</h2>
            <p className="mb-6 mt-3 font-semibold text-heading">{owner.role}</p>
            {!owner.bio && <p className="mb-6 text-lg leading-relaxed text-muted-foreground">A love for the outdoors. A place for good company. Welcome to TravelBuddy Tours & Treks.</p>}
            <MemberDetails member={owner} />
            <p className="mt-8 border-t border-border pt-6 font-script text-2xl text-heading">Collect moments, not things.</p>
          </div>
        </div>
      </section>
      <section aria-labelledby="leaders-heading" className="border-y border-border bg-surface-sunken/30 py-14 md:py-20">
        <div className="mx-auto max-w-6xl px-4">
          <div className="mb-8 max-w-2xl"><p className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">Out on the trail</p><h2 id="leaders-heading" className="mt-3 font-display text-3xl font-bold text-heading md:text-4xl">Meet our trek leaders</h2><p className="mt-3 leading-relaxed text-muted-foreground">Get to know the people who share the journey. More introductions are on the way.</p></div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {trekLeaders.map((member, index) => <article key={member.id} className="min-w-0 overflow-hidden rounded-2xl border border-border bg-surface shadow-paper">
              <Portrait member={member} />
              <div className="p-5"><p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{member.role} · {String(index + 1).padStart(2, '0')}</p><h3 className="mb-3 mt-2 break-words font-display text-xl font-bold text-heading">{member.name || 'Introduction coming soon'}</h3>{!member.name && !member.bio && <p className="text-sm leading-relaxed text-muted-foreground">A new face, a new story. Check back to meet this member of the team.</p>}<MemberDetails member={member} /></div>
            </article>)}
          </div>
        </div>
      </section>
    </>
  )
}
