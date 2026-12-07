import { useEffect, useState } from 'react'
import { ArrowUpRight, Instagram } from 'lucide-react'
import { apiUrl } from '@/lib/api'

const DEFAULT_PROFILE = 'https://www.instagram.com/travelbuddy.pune/'
const FILTERS = [['ALL', 'All'], ['REEL', 'Reels Only'], ['POST', 'Posts Only']]

export default function InstagramFeed() {
  const [feed, setFeed] = useState(null)
  const [loading, setLoading] = useState(true)
  const [failed, setFailed] = useState(false)
  const [filter, setFilter] = useState('ALL')
  const [offset, setOffset] = useState(0)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    setLoading(true)
    setFailed(false)
    if (offset === 0) setFeed(null)
    const controller = new AbortController()
    let cancelled = false
    const timeout = window.setTimeout(() => controller.abort(), 45000)
    async function load() {
      try {
        const response = await fetch(apiUrl(`/instagram/feed?limit=9&offset=${offset}&media_type=${filter}`), { signal: controller.signal })
        if (!response.ok) throw new Error('Feed unavailable')
        const data = await response.json()
        if (!Array.isArray(data.posts)) throw new Error('Invalid feed')
        if (!cancelled) setFeed(previous => ({ ...data, posts: offset === 0 ? data.posts : [...new Map([...(previous?.posts || []), ...data.posts].map(post => [post.shortcode, post])).values()] }))
      } catch {
        if (!cancelled) setFailed(true)
      } finally {
        window.clearTimeout(timeout)
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => { cancelled = true; controller.abort(); window.clearTimeout(timeout) }
  }, [filter, offset, attempt])

  const profile = feed?.profile_url || DEFAULT_PROFILE
  const username = feed?.username || 'travelbuddy.pune'
  const posts = (feed?.posts || []).filter(post => filter === 'ALL' || post.media_type === filter)
  const unavailable = (failed && !feed?.posts?.length) || (!loading && !feed?.posts?.length && filter === 'ALL')

  return (
    <section aria-labelledby="instagram-heading" className="mx-auto max-w-6xl px-4 py-16">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div><p className="text-xs font-bold uppercase tracking-[0.2em] text-muted-foreground">A little closer to the adventure</p><h2 id="instagram-heading" className="mt-3 font-display text-3xl font-bold text-heading md:text-4xl">Fresh from our Instagram.</h2><p className="mt-3 text-muted-foreground">Trail moments, weekend stories and a glimpse of what’s next.</p></div>
        <a href={profile} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-border bg-surface px-4 text-sm font-bold text-heading"><Instagram className="size-4" aria-hidden />@{username}<ArrowUpRight className="size-4" aria-hidden /></a>
      </div>
      <div className="my-6 flex flex-wrap gap-2" role="group" aria-label="Filter Instagram posts">
        {FILTERS.map(([value, label]) => <button type="button" key={value} aria-pressed={filter === value} onClick={() => { setOffset(0); setFilter(value) }} className={`min-h-11 rounded-full border px-5 text-sm font-semibold transition ${filter === value ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-surface text-foreground hover:bg-surface-sunken'}`}>{label}</button>)}
      </div>
      {loading && offset === 0 ? <div role="status" aria-label="Loading Instagram feed"><span className="sr-only">Loading Instagram feed</span><div className="grid gap-5" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 320px), 1fr))' }}>{[0, 1, 2].map(i => <div key={i} aria-hidden className="h-[540px] rounded-2xl border border-border bg-surface-sunken motion-safe:animate-pulse" />)}</div></div>
        : unavailable ? <div className="rounded-2xl border border-border bg-surface p-8 text-center"><Instagram className="mx-auto size-9 text-heading" aria-hidden /><h3 className="mt-4 font-display text-xl font-bold">The stories continue on Instagram.</h3><p className="mt-2 text-muted-foreground">Our feed is temporarily unavailable. Catch the latest posts and reels on our profile.</p><a href={profile} target="_blank" rel="noreferrer" className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-md bg-cta px-5 font-bold text-cta-foreground">Visit @{username}<ArrowUpRight className="size-4" aria-hidden /></a></div>
        : <>
          <p className="mb-4 text-xs text-muted-foreground">{feed.stale ? 'Showing saved posts while we check for updates. ' : ''}Embeds are provided by Instagram. If a post does not load, use its “Open on Instagram” link.</p>
          <p className="sr-only" aria-live="polite">Showing {posts.length} {filter === 'ALL' ? 'posts and reels' : filter === 'REEL' ? 'reels' : 'posts'}</p>
          {posts.length === 0 ? <p className="rounded-xl border border-border bg-surface p-6 text-muted-foreground">No {filter === 'REEL' ? 'reels' : 'posts'} in the latest collection. Try All to see more.</p> : <div className="grid gap-5" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 320px), 1fr))' }}>
            {posts.map(post => <article key={post.shortcode} className="min-w-0 overflow-hidden rounded-2xl border border-border bg-surface shadow-paper">
              <div className="flex items-center justify-between gap-3 p-4 text-xs"><span className="font-bold uppercase tracking-wider text-heading">{post.media_type === 'REEL' ? 'Reel' : 'Post'}</span><time dateTime={post.timestamp} className="text-muted-foreground">{new Date(post.timestamp).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</time></div>
              <iframe src={post.embed_url} title={`Instagram ${post.media_type.toLowerCase()} ${post.shortcode} by @${username}`} width="100%" height="540" frameBorder="0" scrolling="no" allowTransparency="true" allow="encrypted-media" loading="lazy" className="block bg-white" />
              <div className="p-4">{post.caption && <p className="mb-3 line-clamp-3 break-words text-sm leading-relaxed text-muted-foreground">{post.caption}</p>}<a href={post.permalink} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-heading underline underline-offset-4">Open on Instagram<ArrowUpRight className="size-4" aria-hidden /><span className="sr-only">: {post.shortcode}</span></a></div>
            </article>)}
          </div>}
          {failed && <p role="status" className="mt-5 text-sm text-muted-foreground">More posts could not be loaded. Please visit our Instagram profile.</p>}
          {feed?.has_more && <div className="mt-7 text-center"><button type="button" disabled={loading} onClick={() => failed ? setAttempt(value => value + 1) : setOffset(feed.next_offset)} className="min-h-11 rounded-full border border-border bg-surface px-6 font-semibold text-heading disabled:opacity-50">{loading ? 'Loading…' : failed ? 'Retry loading more' : 'Load more'}</button></div>}
          <p className="mt-6 text-center text-xs leading-relaxed text-muted-foreground">Showing {posts.length} of {feed?.total ?? posts.length} available {filter === 'REEL' ? 'reels' : 'posts'}. Instagram may limit anonymous access to the timeline. <a href={profile} target="_blank" rel="noreferrer" className="underline">See the full profile on Instagram</a>.</p>
        </>}
    </section>
  )
}
