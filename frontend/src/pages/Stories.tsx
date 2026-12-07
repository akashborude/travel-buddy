import { ScriptHeading } from '@/components/journal/Journal'
import { Seo } from '@/components/seo/Seo'
import { PastBatchCard } from '@/components/trek/TrekCard'
import { EmptyState, ErrorState, PageLoader } from '@/components/ui/Feedback'
import { useApi } from '@/hooks/useApi'
import type { BatchWithTrek } from '@/lib/types'

export default function Stories() {
  const { data, error, loading, reload } = useApi<BatchWithTrek[]>('/batches?when=past&limit=120')
  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <Seo
        title="Past Trek Stories & Photos | TravelBuddy"
        description="Explore past TravelBuddy trek batches, see where the group went and relive the Sahyadri adventures through shared photos."
        path="/past-trips"
      />
      <ScriptHeading as="h1" className="text-4xl md:text-5xl">
        Past Treks, Real Stories
      </ScriptHeading>
      <p className="mt-2 text-muted-foreground">Find your batch, relive the trail and share the memories.</p>
      <div className="mt-10">
        {loading && !data ? (
          <PageLoader />
        ) : error && !data ? (
          <ErrorState message={error} onRetry={reload} />
        ) : !data || data.length === 0 ? (
          <EmptyState title="The first stories are on their way" />
        ) : (
          <div className="grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-4">
            {data.map((b) => (
              <PastBatchCard key={b.id} batch={b} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
