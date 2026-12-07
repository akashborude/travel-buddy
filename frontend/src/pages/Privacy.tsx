import { ScriptHeading } from '@/components/journal/Journal'
import { Seo } from '@/components/seo/Seo'
import { useConfig, whatsappLink } from '@/store/config'

/** Short, plain-language privacy notice (India DPDP Act). Linked from the lead popup and footer. */
export default function Privacy() {
  const config = useConfig()
  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <Seo title="Privacy Policy | TravelBuddy Tours & Treks" description="Read how TravelBuddy collects, uses, stores and protects information shared when you enquire or book a trek." path="/privacy" />
      <ScriptHeading as="h1" className="text-4xl">Privacy</ScriptHeading>
      <div className="mt-6 space-y-5 text-[15px] leading-relaxed">
        <section>
          <h2 className="font-display text-lg font-bold">What we collect</h2>
          <p>Your name and mobile number when you share them with us, and — when you book — your email, traveller names and ages, and an emergency contact. We also note which page or ad brought you to the site.</p>
        </section>
        <section>
          <h2 className="font-display text-lg font-bold">Why</h2>
          <p>To help you plan and book treks, confirm bookings, and keep you safe on the trail. We don't sell your data and don't send marketing spam.</p>
        </section>
        <section>
          <h2 className="font-display text-lg font-bold">How long</h2>
          <p>Enquiries we can't help with are deleted after about a year. Booking records are kept as long as needed for accounts and safety.</p>
        </section>
        <section>
          <h2 className="font-display text-lg font-bold">Your choices</h2>
          <p>
            Ask us to see, correct or delete your details any time on{' '}
            <a className="font-semibold text-heading underline" href={whatsappLink(config.business_phone, 'Hi! Please delete my details from TravelBuddy.')} target="_blank" rel="noreferrer">WhatsApp</a>
            {config.business_email && <> or at <a className="font-semibold text-heading underline" href={`mailto:${config.business_email}`}>{config.business_email}</a></>}.
          </p>
        </section>
      </div>
    </div>
  )
}
