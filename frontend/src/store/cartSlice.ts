import { createSelector, createSlice, type PayloadAction } from '@reduxjs/toolkit'

/** Display-only cart data; the server always recalculates prices. */
export interface CartItem {
  batchId: number
  trekSlug: string
  trekTitle: string
  startDate: string
  endDate: string
  price: number
  pax: number
  maxPax: number
  coverUrl: string
  pickupPoints: string[]
}
export const CART_STORAGE_KEY = 'tb-backpack-v1'

function isCartItem(value: unknown): value is CartItem {
  if (!value || typeof value !== 'object') return false
  const i = value as CartItem
  return Number.isInteger(i.batchId) && Number.isInteger(i.pax) && i.pax > 0 &&
    Number.isInteger(i.maxPax) && i.maxPax >= i.pax && Number.isFinite(i.price) && i.price >= 0 &&
    [i.trekSlug, i.trekTitle, i.startDate, i.endDate, i.coverUrl].every(v => typeof v === 'string') &&
    Array.isArray(i.pickupPoints) && i.pickupPoints.every(v => typeof v === 'string')
}

export function loadCart(): CartItem[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(CART_STORAGE_KEY) ?? '[]')
    return Array.isArray(parsed) ? parsed.filter(isCartItem) : []
  } catch { return [] }
}

export const cartSlice = createSlice({
  name: 'cart',
  initialState: { items: [] as CartItem[], open: false },
  reducers: {
    setOpen(state, action: PayloadAction<boolean>) { state.open = action.payload },
    add(state, action: PayloadAction<CartItem>) {
      const item = { ...action.payload, pax: Math.max(1, Math.min(action.payload.pax, action.payload.maxPax)) }
      if (!isCartItem(item)) return
      const index = state.items.findIndex(i => i.batchId === item.batchId)
      if (index === -1) state.items.push(item)
      else state.items[index] = item
    },
    updatePax(state, action: PayloadAction<{ batchId: number; pax: number }>) {
      const item = state.items.find(i => i.batchId === action.payload.batchId)
      if (item && Number.isInteger(action.payload.pax)) item.pax = Math.max(1, Math.min(action.payload.pax, item.maxPax))
    },
    remove(state, action: PayloadAction<number>) { state.items = state.items.filter(i => i.batchId !== action.payload) },
    clear(state) { state.items = [] },
  },
})

export const selectCartTotals = createSelector(
  [(state: { cart: { items: CartItem[] } }) => state.cart.items],
  items => ({ count: items.reduce((n, i) => n + i.pax, 0), total: items.reduce((n, i) => n + i.pax * i.price, 0) }),
)
