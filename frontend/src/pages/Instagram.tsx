import InstagramFeed from '@/components/InstagramFeed'
import { Seo } from '@/components/seo/Seo'

export default function InstagramPage() {
  return <><Seo title="TravelBuddy on Instagram | Trek Photos & Updates" description="Follow TravelBuddy for trek photos, trip updates and outdoor inspiration from the Sahyadri around Pune." path="/instagram" /><h1 className="sr-only">TravelBuddy on Instagram</h1><InstagramFeed /></>
}
