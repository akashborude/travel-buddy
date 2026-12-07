import { backendUnavailable, getBackendOrigin, type Env } from '../_shared/backend'

export const onRequest = async ({ request, env }: { request: Request; env: Env }): Promise<Response> => {
  const backend = getBackendOrigin(env)
  if (!backend) return backendUnavailable()
  const url = new URL(request.url)
  return fetch(new Request(backend + url.pathname + url.search, request))
}
