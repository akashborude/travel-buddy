export interface Env {
  BACKEND_URL?: string
}

export function getBackendOrigin(env: Env): string | null {
  if (!env.BACKEND_URL) return null
  try {
    const url = new URL(env.BACKEND_URL)
    if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) return null
    return url.origin
  } catch {
    return null
  }
}

export function backendUnavailable(): Response {
  return new Response('BACKEND_URL must be configured as the HTTPS origin of the TravelBuddy API.', {
    status: 503,
    headers: { 'content-type': 'text/plain; charset=utf-8', 'x-robots-tag': 'noindex' },
  })
}
