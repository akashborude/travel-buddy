import { List, Map as MapIcon, Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { ScriptHeading } from '@/components/journal/Journal'
import { Seo } from '@/components/seo/Seo'
import { CATEGORY_ICON } from '@/components/trek/TrekBits'
import { TrailMap } from '@/components/trek/TrailMap'
import { TrekCard } from '@/components/trek/TrekCard'
import { inputClass } from '@/components/ui/Field'
import { EmptyState, ErrorState, PageLoader } from '@/components/ui/Feedback'
import { useApi } from '@/hooks/useApi'
import { cn } from '@/lib/cn'
import { CATEGORIES, CATEGORY_META } from '@/lib/constants'
import type { Category, TrekSummary } from '@/lib/types'

export default function Treks() {
  const [params, setParams] = useSearchParams()
  const category = (params.get('category') || '') as Category | ''
  const [query, setQuery] = useState(params.get('q') ?? '')
  const [view, setView] = useState<'list' | 'map'>('list')
  const { data, error, loading, reload } = useApi<TrekSummary[]>('/treks')

  useEffect(() => {
    const t = setTimeout(() => {
      const next = new URLSearchParams(params)
      if (query) next.set('q', query)
      else next.delete('q')
      if (next.toString() !== params.toString()) setParams(next, { replace: true })
    }, 250)
    return () => clearTimeout(t)
  }, [query, params, setParams])

  const setCategory = (c: Category | '') => {
    const next = new URLSearchParams(params)
    if (c) next.set('category', c)
    else next.delete('category')
    setParams(next, { replace: true })
  }

  const q = query.trim().toLowerCase()
  const filtered = (data ?? []).filter((t) => (!category || t.category === category) && (!q || `${t.title} ${t.region} ${t.tagline}`.toLowerCase().includes(q)))
  const chip = (active: boolean) => cn('flex shrink-0 items-center gap-1.5 rounded-full border px-4 py-1.5 text-sm font-semibold', active ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-surface')

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <Seo
        title="Sahyadri Treks Near Pune | Browse Trips & Dates | TravelBuddy"
        description="Compare Sahyadri treks near Pune by route, difficulty and trip type. Find waterfalls, forts, forest trails and camping with upcoming dates."
        path="/treks"
      />
      <ScriptHeading as="h1" className="text-4xl md:text-5xl">
        Explore Sahyadri
      </ScriptHeading>
      <p className="mt-2 text-muted-foreground">Waterfalls, forts, forest trails and starry campsites around Pune.</p>

      <div className="mt-6 flex flex-col gap-3 md:flex-row md:items-center">
        <label className="relative flex-1">
          <span className="sr-only">Search treks</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search treks, places near Pune..." className={cn(inputClass, 'h-11 pl-9')} type="search" />
        </label>
        <div className="flex rounded-md border border-border bg-surface p-1" role="group" aria-label="View">
          {(['list', 'map'] as const).map((v) => (
            <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={cn('flex items-center gap-1 rounded px-3 py-1.5 text-sm font-semibold', view === v ? 'bg-primary text-primary-foreground' : 'text-muted-foreground')}>
              {v === 'list' ? <List className="size-4" aria-hidden /> : <MapIcon className="size-4" aria-hidden />} {v === 'list' ? 'List' : 'Map'}
            </button>
          ))}
        </div>
      </div>

      <div className="scrollbar-none mt-4 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter by type">
        <button type="button" onClick={() => setCategory('')} aria-pressed={!category} className={chip(!category)}>
          All treks
        </button>
        {CATEGORIES.map((c) => {
          const Icon = CATEGORY_ICON[c]
          return (
            <button key={c} type="button" onClick={() => setCategory(c)} aria-pressed={category === c} className={chip(category === c)}>
              <Icon className="size-4" aria-hidden /> {CATEGORY_META[c].label}
            </button>
          )
        })}
      </div>

      <div className="mt-8">
        {loading && !data ? (
          <PageLoader />
        ) : error && !data ? (
          <ErrorState message={error} onRetry={reload} />
        ) : filtered.length === 0 ? (
          <EmptyState title="Lost the trail?">No treks match. Try another filter.</EmptyState>
        ) : view === 'map' ? (
          <TrailMap treks={filtered} className="h-[65dvh] min-h-[420px]" />
        ) : (
          <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((t) => (
              <TrekCard key={t.id} trek={t} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
