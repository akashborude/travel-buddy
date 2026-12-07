// Captures first-touch attribution once per browser session (Instagram ads, WhatsApp links...).
const KEY = 'tb-attribution-v1'
const FIELDS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'] as const

export interface Attribution {
  landing_path: string
  utm_source: string
  utm_medium: string
  utm_campaign: string
  utm_content: string
}

const EMPTY: Attribution = { landing_path: '', utm_source: '', utm_medium: '', utm_campaign: '', utm_content: '' }

export function captureAttribution(loc: Pick<Location, 'pathname' | 'search'> = window.location): Attribution {
  try {
    const saved = sessionStorage.getItem(KEY)
    if (saved) return { ...EMPTY, ...(JSON.parse(saved) as Partial<Attribution>) }
    const params = new URLSearchParams(loc.search)
    const next: Attribution = { ...EMPTY, landing_path: loc.pathname.slice(0, 300) }
    for (const f of FIELDS) next[f] = (params.get(f) ?? '').slice(0, 120)
    sessionStorage.setItem(KEY, JSON.stringify(next))
    return next
  } catch {
    return { ...EMPTY, landing_path: loc.pathname }
  }
}

export function getAttribution(): Attribution {
  try {
    const saved = sessionStorage.getItem(KEY)
    return saved ? { ...EMPTY, ...(JSON.parse(saved) as Partial<Attribution>) } : captureAttribution()
  } catch {
    return EMPTY
  }
}
