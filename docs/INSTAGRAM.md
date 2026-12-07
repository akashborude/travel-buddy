# Instagram timeline

Open `/instagram` using the Instagram tab beside Stories. The homepage does not
load Instagram. The page includes All / Reels Only / Posts Only filters, nine
cards per page, Load more, lazy embeds and direct links for unavailable embeds.

## Setup

From `backend`, install `python -m pip install -r requirements.txt` and configure:

```dotenv
IG_USERNAME=travelbuddy.pune
IG_MAX_POSTS=90
IG_CACHE_PATH=instagram_cache.json
```

Run the existing `uvicorn app.main:app` entrypoint, or `uvicorn main:app`.
`backend/main.py` exports the existing application including its configured CORS
middleware. Set `CORS_ORIGINS` to the frontend origin for a cross-origin deployment.
The frontend uses its existing `VITE_API_URL` setting or `/api` proxy.

## API

- `GET /api/instagram/feed?limit=9&offset=0&media_type=ALL` is public.
  `limit` accepts 1–30, `offset` 0–500, and media_type ALL / REEL / POST.
  Filters apply before pagination. The response includes username, profile_url,
  cached_at (UTC ISO string, null before a successful fetch), posts, stale, total,
  next_offset, has_more and collection_limit. Posts include the requested media
  type, caption, timestamp, shortcode, permalink and embed URL.
- `POST /api/instagram/refresh` requires the existing admin session. It bypasses
  the six-hour freshness test but never the five-minute attempt cooldown. The
  response includes refresh_status: updated, fresh, cooldown, in_progress or
  unavailable. A public visitor cannot force an upstream scrape.

## Caching and limits

Instaloader iterates `islice(profile.get_posts(), limit)` without downloading
media. Anonymous connection/rate-limit/login failures trigger one requests GET
to the requested web_profile_info endpoint with the supplied headers. Both
paths have request timeouts; Instaloader retries and long 429 waits are disabled.
New Instaloader queries stop after a 30-second budget; an already-running request
finishes under its request timeout before fallback. OS DNS resolution can still
take longer than an HTTP timeout.

The service refreshes a bounded collection (90 by default, configurable 9–500),
not just the nine cards displayed. Older cached entries are retained when a
fallback returns a shorter timeline. Successfully fetched entries are sorted by
date and deduplicated. Empty or failed upstream results never clear good posts.

Fresh cache responses make no Instagram calls for 21,600 seconds. Stale responses
are returned immediately and refreshed in a background thread. An initial cold
request fetches off the event loop; if it fails, the API returns an empty feed
with a profile link. The UI has a 45-second timeout and graceful fallback.

Atomic replacement prevents partial JSON writes. Thread and OS file locks prevent
overlapping fetches by workers sharing the same local disk. The last attempt is
written before each fetch, so failed requests and process restarts still respect
the 300-second cooldown. Corrupt/missing caches are recoverable. A cache for another
username is ignored. Do not place different profiles on the same cache path.

Use a persistent writable disk for IG_CACHE_PATH in production. Ephemeral hosts
lose the cache on restart. Separate replicas need a shared cache/lock service or
a single scraping instance; independent disks cannot coordinate upstream limits.

## Availability

Anonymous scraping and the undocumented fallback are best-effort. Instagram can
block either endpoint or require login; the fallback does not paginate a complete
archive. The page exposes every cached post, but cannot promise all historical
posts, private content or permanently available embeds. The full-profile link
remains available. No proxies, login bypasses, cookies, or Meta Graph API keys
are used. The documented collection limit is explicit rather than an unlimited
scraping loop.

If your hosting adds Content-Security-Policy, permit `frame-src
https://www.instagram.com`. Instagram iframes can require cookies or user login;
cross-origin restrictions prevent this app from inspecting their contents.

## Validation

Backend tests cover cache hits, stale refresh, failed/cold fetches, fallback
parsing, cooldown across service instances, competing workers, admin-only refresh
and filtered pagination. Frontend tests cover loading, filters, error and empty
states. Manually verify the `/instagram` page at 390px and desktop widths, both
themes, Load more and direct Instagram links with embeds blocked.

Reference: https://instaloader.github.io/troubleshooting.html
