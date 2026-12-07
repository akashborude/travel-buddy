import { TicketPercent, UserRound, CalendarDays, Images, LayoutDashboard, ListOrdered, LogOut, MessageSquareQuote, Mountain, Wallet } from 'lucide-react'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { Logo } from '@/components/layout/Logo'
import { ThemeToggle } from '@/components/layout/ThemeToggle'
import { Seo } from '@/components/seo/Seo'
import { ErrorState, PageLoader } from '@/components/ui/Feedback'
import { ApiError, api, errorMessage } from '@/lib/api'
import { cn } from '@/lib/cn'
import type { AdminUser, Dashboard } from '@/lib/types'

const AdminContext = createContext<{ admin: AdminUser; refreshCounts: () => void; counts: Dashboard | null } | null>(null)
export const useAdmin = () => {
  const ctx = useContext(AdminContext)
  if (!ctx) throw new Error('useAdmin outside AdminLayout')
  return ctx
}

const NAV = [
  { to: '/admin/coupons', label: 'Coupons', icon: TicketPercent, end: false, badge: null },
  { to: '/admin/leads', label: 'Leads', icon: UserRound, end: false, badge: 'leads_new' as const },
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true, badge: null },
  { to: '/admin/payments', label: 'Payments to verify', icon: Wallet, end: false, badge: 'pending_verification' as const },
  { to: '/admin/orders', label: 'Bookings', icon: ListOrdered, end: false, badge: null },
  { to: '/admin/treks', label: 'Treks', icon: Mountain, end: false, badge: null },
  { to: '/admin/batches', label: 'Batches', icon: CalendarDays, end: false, badge: null },
  { to: '/admin/photos', label: 'Photos', icon: Images, end: false, badge: null },
  { to: '/admin/experiences', label: 'Stories', icon: MessageSquareQuote, end: false, badge: 'experiences_pending' as const },
]

export default function AdminLayout() {
  const [admin, setAdmin] = useState<AdminUser | null>(null)
  const [state, setState] = useState<'loading' | 'ok' | 'unauth' | 'error'>('loading')
  const [loadError, setLoadError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [counts, setCounts] = useState<Dashboard | null>(null)
  const [tick, setTick] = useState(0)
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => {
    setState('loading')
    api
      .get<AdminUser>('/admin/me')
      .then((a) => {
        setAdmin(a)
        setState('ok')
      })
      .catch((err: unknown) => {
        if (err instanceof ApiError && err.status === 401) setState('unauth')
        else {
          setLoadError(errorMessage(err))
          setState('error')
        }
      })
  }, [attempt])

  useEffect(() => {
    if (state !== 'ok') return
    api.get<Dashboard>('/admin/dashboard').then(setCounts).catch(() => undefined)
  }, [state, tick, location.pathname])

  if (state === 'loading') return <><Seo title="TravelBuddy Admin" description="Private TravelBuddy administration area." noIndex /><PageLoader label="Opening base camp..." /></>
  if (state === 'error')
    return (
      <div className="px-4 py-16">
        <Seo title="TravelBuddy Admin" description="Private TravelBuddy administration area." noIndex />
        <ErrorState message={loadError} onRetry={() => setAttempt((a) => a + 1)} />
      </div>
    )
  if (state === 'unauth' || !admin) return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />

  const logout = async () => {
    await api.post('/admin/logout').catch(() => undefined)
    navigate('/admin/login', { replace: true })
  }

  return (
    <AdminContext.Provider value={{ admin, counts, refreshCounts: () => setTick((t) => t + 1) }}>
      <Seo title="TravelBuddy Admin" description="Private TravelBuddy administration area." noIndex />
      <div className="min-h-dvh bg-background md:grid md:grid-cols-[240px_1fr]" style={{ backgroundImage: 'none' }}>
        <aside className="border-b border-border bg-surface md:sticky md:top-0 md:h-dvh md:border-b-0 md:border-r">
          <div className="flex items-center justify-between p-4">
            <Logo to="/admin" compact />
            <div className="md:hidden">
              <ThemeToggle />
            </div>
          </div>
          <nav className="scrollbar-none flex gap-1 overflow-x-auto px-2 pb-2 md:flex-col md:overflow-visible" aria-label="Admin">
            {NAV.map((n) => {
              const badge = n.badge && counts ? counts[n.badge] : 0
              return (
                <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => cn('flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-sm font-semibold', isActive ? 'bg-primary text-primary-foreground' : 'hover:bg-surface-sunken')}>
                  <n.icon className="size-4" aria-hidden />
                  {n.label}
                  {badge > 0 && <span className="ml-auto rounded-full bg-danger px-1.5 text-[11px] font-bold text-white">{badge}</span>}
                </NavLink>
              )
            })}
          </nav>
          <div className="hidden items-center justify-between gap-2 border-t border-border p-4 md:absolute md:inset-x-0 md:bottom-0 md:flex">
            <span className="truncate text-sm text-muted-foreground">@{admin.username}</span>
            <div className="flex items-center gap-2">
              <ThemeToggle />
              <button type="button" onClick={logout} className="grid size-10 place-items-center rounded-full border border-border" aria-label="Log out">
                <LogOut className="size-4" aria-hidden />
              </button>
            </div>
          </div>
        </aside>
        <main className="min-w-0 p-4 md:p-8">
          <Outlet />
          <button type="button" onClick={logout} className="mt-10 text-sm font-semibold text-muted-foreground underline md:hidden">
            Log out
          </button>
        </main>
      </div>
    </AdminContext.Provider>
  )
}

export function AdminTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <h1 className="font-display text-2xl font-bold md:text-3xl">{title}</h1>
      {children && <div className="flex flex-wrap items-center gap-3">{children}</div>}
    </div>
  )
}
