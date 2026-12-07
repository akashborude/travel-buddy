import { Link } from 'react-router'
import { MountainArt } from '@/components/journal/Journal'
import { Seo } from '@/components/seo/Seo'
import { buttonClass } from '@/components/ui/Button'

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-4 py-16 text-center">
      <Seo title="Page Not Found | TravelBuddy" description="This TravelBuddy page could not be found. Return to the homepage to explore Sahyadri treks around Pune." noIndex />
      <div className="h-40 w-full overflow-hidden rounded-xl">
        <MountainArt seed={3} />
      </div>
      <h1 className="mt-6 font-script text-4xl font-bold text-heading">Lost the trail?</h1>
      <p className="mt-2 text-muted-foreground">Even the best trekkers do. This page doesn't exist.</p>
      <Link to="/" className={buttonClass('cta', 'md', 'mt-6')}>
        Back to base camp
      </Link>
    </div>
  )
}
