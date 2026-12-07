// Visitor (lead) state: shared across routes and persisted -> Redux, per docs/frontend-state.md.
// MERGE NOTE: register `visitor: visitorReducer` in src/store/index.ts and persist with
// saveVisitor(store.getState().visitor) in the existing store subscription (PATCHES.md §F2).
import { createSlice, type PayloadAction } from '@reduxjs/toolkit'

export const VISITOR_KEY = 'tb-visitor-v1'

export interface VisitorState {
  name: string
  phone: string
  leadId: number | null
  welcomePending: boolean
}

export const initialVisitor: VisitorState = { name: '', phone: '', leadId: null, welcomePending: false }

export function loadVisitor(): VisitorState {
  try {
    const raw = localStorage.getItem(VISITOR_KEY)
    if (!raw) return initialVisitor
    const p = JSON.parse(raw) as Partial<VisitorState>
    return {
      name: typeof p.name === 'string' ? p.name.slice(0, 120) : '',
      phone: typeof p.phone === 'string' && /^[6-9]\d{9}$/.test(p.phone) ? p.phone : '',
      leadId: typeof p.leadId === 'number' ? p.leadId : null,
      welcomePending: false, // never persisted
    }
  } catch {
    return initialVisitor
  }
}

export function saveVisitor(state: VisitorState) {
  try {
    const { welcomePending: _ignored, ...persisted } = state
    localStorage.setItem(VISITOR_KEY, JSON.stringify(persisted))
  } catch {
    /* storage disabled */
  }
}

const visitorSlice = createSlice({
  name: 'visitor',
  initialState: initialVisitor,
  reducers: {
    visitorIdentified(state, action: PayloadAction<{ name: string; phone: string; leadId: number | null }>) {
      state.name = action.payload.name.trim().slice(0, 120)
      state.phone = action.payload.phone
      state.leadId = action.payload.leadId
      state.welcomePending = true
    },
    welcomeShown(state) {
      state.welcomePending = false
    },
    visitorCleared() {
      return initialVisitor
    },
  },
})

export const { visitorIdentified, welcomeShown, visitorCleared } = visitorSlice.actions
export const visitorReducer = visitorSlice.reducer

export const firstName = (name: string) => name.trim().split(/\s+/)[0] ?? ''

/** Pages where the lead popup must never appear. */
export function isLeadPopupAllowed(pathname: string) {
  return !/^\/(admin|checkout|booking)(\/|$)/.test(pathname)
}

export function shouldAskForLead(state: VisitorState, pathname: string) {
  // Ignore legacy saved dismissals so each unknown visitor must identify.
  return !state.phone && isLeadPopupAllowed(pathname)
}

/** Normalise like the backend: returns 10 digits or null. */
export function normalizePhone(value: string): string | null {
  let d = value.replace(/\D/g, '')
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2)
  else if (d.length === 11 && d.startsWith('0')) d = d.slice(1)
  return /^[6-9]\d{9}$/.test(d) ? d : null
}
