import { lazy, Suspense, useCallback, useEffect, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router'
import { captureAttribution } from '@/lib/utm'
import { useAppDispatch, useAppSelector } from '@/store/hooks'
import { isLeadPopupAllowed, shouldAskForLead, visitorIdentified, welcomeShown } from '@/store/visitorSlice'

// Lazy so the modals cost nothing for returning visitors.
const LeadModal = lazy(() => import('./LeadModal').then((m) => ({ default: m.LeadModal })))
const WelcomeModal = lazy(() => import('./WelcomeModal').then((m) => ({ default: m.WelcomeModal })))

export const LEAD_DELAY_MS = 1500

/** Mount once inside PublicLayout. Owns the lead -> welcome flow. Exposes `requestLead` via render prop. */
export function VisitorGate({ children }: { children?: (requestLead: () => void) => ReactNode }) {
  const visitor = useAppSelector((s) => s.visitor)
  const dispatch = useAppDispatch()
  const { pathname } = useLocation()
  const [leadOpen, setLeadOpen] = useState(false)

  useEffect(() => {
    captureAttribution()
  }, [])

  useEffect(() => {
    if (!shouldAskForLead(visitor, pathname)) {
      setLeadOpen(false)
      return
    }
    const t = window.setTimeout(() => setLeadOpen(true), LEAD_DELAY_MS)
    return () => window.clearTimeout(t)
  }, [visitor, pathname])

  const requestLead = useCallback(() => { if (isLeadPopupAllowed(pathname)) setLeadOpen(true) }, [pathname])

  return (
    <>
      {children?.(requestLead)}
      <Suspense fallback={null}>
        {leadOpen && (
          <LeadModal
            open={leadOpen}
            onDone={(v) => {
              setLeadOpen(false)
              dispatch(visitorIdentified(v))
            }}
          />
        )}
        {isLeadPopupAllowed(pathname) && visitor.welcomePending && <WelcomeModal open name={visitor.name} onClose={() => dispatch(welcomeShown())} />}
      </Suspense>
    </>
  )
}
