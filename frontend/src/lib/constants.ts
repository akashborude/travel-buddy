import type { Category, Difficulty, OrderStatus } from './types'

export const CATEGORY_META: Record<Category, { label: string; light: string; dark: string }> = {
  waterfall: { label: 'Waterfalls', light: '#2B7A9B', dark: '#7CC4E0' },
  fort: { label: 'Forts', light: '#B23A3A', dark: '#F07167' },
  hill: { label: 'Hills & Peaks', light: '#1F4D3A', dark: '#8FBF9F' },
  forest: { label: 'Forest Trails', light: '#2E6B4F', dark: '#6FCF97' },
  camping: { label: 'Camping', light: '#C2410C', dark: '#FF8A5B' },
  beach: { label: 'Beaches', light: '#B07C00', dark: '#FFC93C' },
}

export const CATEGORIES = Object.keys(CATEGORY_META) as Category[]

export const DIFFICULTY_LABEL: Record<Difficulty, string> = { easy: 'Easy', moderate: 'Moderate', difficult: 'Difficult' }

export const MOODS: Array<{ label: string; emoji: string; category?: Category }> = [
  { label: 'Chase Waterfalls', emoji: '💦', category: 'waterfall' },
  { label: 'Sunrise from a Fort', emoji: '🏰', category: 'fort' },
  { label: 'Lost in the Jungle', emoji: '🌿', category: 'forest' },
  { label: 'Touch the Summit', emoji: '⛰️', category: 'hill' },
  { label: 'Night under Stars', emoji: '⛺', category: 'camping' },
]

export const STATUS_META: Record<OrderStatus, { label: string; tone: 'success' | 'warning' | 'danger' | 'info' | 'muted' }> = {
  PENDING_PAYMENT: { label: 'Awaiting payment', tone: 'warning' },
  PAYMENT_SUBMITTED: { label: 'Verifying payment', tone: 'info' },
  CONFIRMED: { label: 'Confirmed', tone: 'success' },
  EXPIRED: { label: 'Seat hold expired', tone: 'muted' },
  REJECTED: { label: 'Payment not verified', tone: 'danger' },
  CANCELLED: { label: 'Cancelled', tone: 'muted' },
}

/** Pune city centre - always shown on the trail map. */
export const PUNE = { lat: 18.5204, lng: 73.8567 }
