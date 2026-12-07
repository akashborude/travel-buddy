const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })

export const formatINR = (amount: number) => inr.format(amount)

/** Parse 'YYYY-MM-DD' as a local calendar date (avoids timezone shifting). */
export function parseDate(value: string): Date {
  const [y, m, d] = value.slice(0, 10).split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1)
}

export function formatDate(value: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) {
  return parseDate(value).toLocaleDateString('en-IN', opts)
}

export function formatDateRange(start: string, end: string) {
  if (start === end) return formatDate(start, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
  const s = parseDate(start)
  const e = parseDate(end)
  const sameMonth = s.getMonth() === e.getMonth()
  const left = s.toLocaleDateString('en-IN', sameMonth ? { day: 'numeric' } : { day: 'numeric', month: 'short' })
  return `${left} - ${e.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`
}

export function formatDateTime(value: string) {
  return new Date(value).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
}

export function dayParts(value: string) {
  const d = parseDate(value)
  return { day: d.getDate(), month: d.toLocaleDateString('en-IN', { month: 'short' }).toUpperCase() }
}

export function slugify(text: string) {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120)
}

/** Cloudinary on-the-fly resize; returns other URLs (local /media, /seed-photos) unchanged. */
export function img(url: string, width: number) {
  if (!url.includes('res.cloudinary.com') || !url.includes('/upload/')) return url
  return url.replace('/upload/', `/upload/f_auto,q_auto,c_fill,w_${width}/`)
}
