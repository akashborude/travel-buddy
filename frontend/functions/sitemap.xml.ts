import { backendUnavailable, getBackendOrigin, type Env } from './_shared/backend'

interface TrekRecord {
  slug?: unknown
}

const publicPaths = ['/', '/about', '/team', '/treks', '/reviews', '/past-trips', '/gallery', '/instagram', '/privacy']
const xmlEntities: Record<string, string> = { '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }

function xmlEscape(value: string) {
  return value.replace(/[<>&'"]/g, character => xmlEntities[character])
}

function isTrekRecord(value: unknown): value is TrekRecord {
  return typeof value === 'object' && value !== null && 'slug' in value
}

export const onRequestGet = async ({ request, env }: { request: Request; env: Env }): Promise<Response> => {
  const backend = getBackendOrigin(env)
  if (!backend) return backendUnavailable()

  let treks: TrekRecord[]
  try {
    const response = await fetch(`${backend}/api/treks`, { headers: { accept: 'application/json' } })
    if (!response.ok) return new Response('Could not load public treks for the sitemap.', { status: 502 })
    const body: unknown = await response.json()
    if (!Array.isArray(body)) return new Response('The public treks endpoint returned an invalid sitemap source.', { status: 502 })
    treks = body.filter(isTrekRecord)
  } catch {
    return new Response('The public treks endpoint is unavailable for sitemap generation.', { status: 502 })
  }

  const origin = new URL(request.url).origin
  const urls = [
    ...publicPaths,
    ...treks.flatMap(trek => typeof trek.slug === 'string' && trek.slug ? [`/treks/${encodeURIComponent(trek.slug)}`] : []),
  ]
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map(path => `  <url><loc>${xmlEscape(new URL(path, origin).href)}</loc></url>`).join('\n')}\n</urlset>`

  return new Response(xml, {
    headers: {
      'content-type': 'application/xml; charset=utf-8',
      'cache-control': 'public, max-age=900, s-maxage=900',
    },
  })
}
