import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { api, errorMessage } from '@/lib/api'

interface State<T> {
  path: string | null
  data: T | undefined
  error: string | null
  loading: boolean
}

const cache = new Map<string, unknown>()
const listeners = new Set<() => void>()
let revision = 0
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
const getRevision = () => revision

/** Preserve current data during refreshes; invalidate all active consumers after edits. */
export function useApi<T>(path: string | null, { cacheable = true }: { cacheable?: boolean } = {}) {
  const version = useSyncExternalStore(subscribe, getRevision, getRevision)
  const [state, setState] = useState<State<T>>(() => ({
    path,
    data: path && cacheable ? cache.get(path) as T | undefined : undefined,
    error: null,
    loading: path !== null,
  }))
  const [tick, setTick] = useState(0)
  const reload = useCallback(() => setTick(t => t + 1), [])

  useEffect(() => {
    // Refresh when returning from another tab (for example, after an admin edit).
    const onFocus = () => { if (document.visibilityState !== 'hidden') reload() }
    window.addEventListener('focus', onFocus)
    return () => window.removeEventListener('focus', onFocus)
  }, [reload])

  useEffect(() => {
    if (path === null) {
      setState({ path, data: undefined, error: null, loading: false })
      return
    }
    let cancelled = false
    const cached = cacheable ? cache.get(path) as T | undefined : undefined
    setState(previous => ({ path, data: previous.path === path ? previous.data ?? cached : cached, error: null, loading: true }))
    api.get<T>(path)
      .then(data => {
        // Requests started before invalidation must not restore stale cache entries.
        if (cancelled || version !== revision) return
        if (cacheable) cache.set(path, data)
        setState({ path, data, error: null, loading: false })
      })
      .catch((err: unknown) => {
        if (!cancelled && version === revision) {
          setState(previous => ({ ...previous, error: errorMessage(err), loading: false }))
        }
      })
    return () => { cancelled = true }
  }, [path, tick, cacheable, version])

  const setData = useCallback((data: T) => {
    if (path && cacheable) cache.set(path, data)
    setState({ path, data, loading: false, error: null })
  }, [path, cacheable])
  // Never expose the previous route's data while its replacement is loading.
  const current = state.path === path ? state : { data: undefined, error: null, loading: path !== null }
  return { data: current.data, error: current.error, loading: current.loading, reload, setData }
}

export function clearApiCache() {
  cache.clear()
  revision += 1
  listeners.forEach(listener => listener())
}
