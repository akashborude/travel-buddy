import { loadVisitor, saveVisitor, visitorReducer } from './visitorSlice'
import { configureStore } from '@reduxjs/toolkit'
import { cartSlice, CART_STORAGE_KEY, loadCart } from './cartSlice'
import { themeSlice, type Theme } from './themeSlice'
import { configApi } from './configApi'

export const store = configureStore({
  reducer: { visitor: visitorReducer, cart: cartSlice.reducer, theme: themeSlice.reducer, [configApi.reducerPath]: configApi.reducer },
  preloadedState: {
    visitor: loadVisitor(),
    cart: { items: loadCart(), open: false },
    // index.html applies the saved/system preference before React loads.
    theme: { value: (document.documentElement.classList.contains('dark') ? 'dark' : 'light') as Theme },
  },
  middleware: getDefaultMiddleware => getDefaultMiddleware().concat(configApi.middleware),
})

let previousVisitor = store.getState().visitor
let previousItems = store.getState().cart.items
let previousTheme: Theme | undefined
function syncPreferences() {
  const { cart, theme, visitor } = store.getState()
  if (visitor !== previousVisitor) { previousVisitor = visitor; saveVisitor(visitor) }
  if (cart.items !== previousItems) {
    previousItems = cart.items
    try { localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart.items)) } catch { /* storage unavailable */ }
  }
  if (theme.value !== previousTheme) {
    previousTheme = theme.value
    document.documentElement.classList.toggle('dark', theme.value === 'dark')
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme.value === 'dark' ? '#0F1A14' : '#1F4D3A')
    try { localStorage.setItem('tb-theme', theme.value) } catch { /* storage unavailable */ }
  }
}
syncPreferences()
store.subscribe(syncPreferences)

export type RootState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch
