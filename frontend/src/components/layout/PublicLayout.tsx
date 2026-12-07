import googleReviews from '@/data/googleReviews.json'

import { VisitorGate } from '@/components/visitor/VisitorGate'
import { VisitorGreeting } from '@/components/visitor/VisitorGreeting'
import { Compass, House, Images, MessageCircle, Ticket, Users } from 'lucide-react'
import { useEffect } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router'
import { cn } from '@/lib/cn'
import { useConfig, whatsappLink } from '@/store/config'
import { BackpackButton } from './BackpackButton'
import { BackpackDrawer } from './BackpackDrawer'
import { Logo } from './Logo'
import { ThemeToggle } from './ThemeToggle'

const NAV = [
  { to: '/', label: 'Home', icon: House, end: true },
  { to: '/treks', label: 'Treks', icon: Compass, end: false },
  { to: '/gallery', label: 'Photos', icon: Images, end: false },
  { to: '/about', label: 'About', icon: Users, end: false },
  { to: '/find-booking', label: 'My Booking', icon: Ticket, end: false },
]

const navClass = ({ isActive }: { isActive: boolean }) =>
  cn(
    'rounded-md px-2 py-2 text-sm font-semibold transition',
    isActive
      ? 'bg-surface-sunken text-heading'
      : 'hover:bg-surface-sunken'
  )

// Fixed: useEffect must not return a non-function value
function ScrollToTop() {
  const { pathname, hash } = useLocation()

  useEffect(() => {
    if (hash) {
      const frame = requestAnimationFrame(() => document.getElementById(hash.slice(1))?.scrollIntoView())
      return () => cancelAnimationFrame(frame)
    }
    window.scrollTo(0, 0)
  }, [pathname, hash])

  return null
}

export function PublicLayout() {
  const config = useConfig()
  const { pathname } = useLocation()
  const onTrekPage = pathname.startsWith('/treks/')

  return (
    <div className="flex min-h-dvh flex-col">
      <ScrollToTop />

      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-cta focus:px-4 focus:py-2"
      >
        Skip to content
      </a>

      <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-4 sm:gap-4">
          <Logo />

          <nav
            className="hidden items-center gap-1 xl:flex"
            aria-label="Main"
          >
            {NAV.map((n) => (
              <NavLink
                key={n.to}
                to={n.to}
                end={n.end}
                className={navClass}
              >
                {n.label}
              </NavLink>
            ))}

            <NavLink to="/reviews" className={navClass}>
              Google Reviews
            </NavLink>
            <NavLink to="/instagram" className={navClass}>Instagram</NavLink>
          </nav>

          <VisitorGate>{requestLead => (
            <div className="flex items-center gap-2">
              <div className="min-w-0 max-w-16 sm:max-w-36 [&>div>button]:max-w-full">
                <VisitorGreeting onChangeDetails={requestLead} />
              </div>
              <ThemeToggle />
              <BackpackButton />
            </div>
          )}</VisitorGate>
        </div>
        <nav className="flex justify-center gap-2 border-t border-border px-4 py-1 xl:hidden" aria-label="Google Reviews and Instagram">
          <NavLink to="/reviews" className={navClass}>Google Reviews</NavLink>
          <NavLink to="/instagram" className={navClass}>Instagram</NavLink>
        </nav>
      </header>

      <main id="main" className="flex-1 pb-0">
        <Outlet />
      </main>

      <footer className="border-t border-border bg-surface pb-20 xl:pb-0">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-10 md:grid-cols-3">
          <div className="space-y-2">
            <Logo />
            <p className="font-script text-xl text-heading">
              Collect moments, not things.
            </p>
          </div>

          <div className="text-sm text-muted-foreground">
            <p className="font-semibold text-foreground">
              Treks around Pune, Mumbai & Nashik
            </p>

            <p>Waterfalls · Forts · Forest trails · Camping</p>

            <p className="mt-2">
              ★ {googleReviews.average.toFixed(1)}/5 across {googleReviews.count} collected Google reviews
            </p>
          </div>

          <div className="text-sm">
            <a
              className="font-semibold text-heading underline"
              href={whatsappLink(
                config.business_phone,
                'Hi TravelBuddy! I have a question about a trek.'
              )}
              target="_blank"
              rel="noreferrer"
            >
              WhatsApp +{config.business_phone}
            </a>

            <p className="mt-2 text-muted-foreground">
              <Link to="/about" className="mr-3 underline">About us</Link>
              <Link to="/about#team" className="mr-3 underline">Our team</Link>
              <Link to="/reviews" className="mr-3 underline">Google Reviews</Link>
              <Link to="/instagram" className="mr-3 underline">Instagram</Link>
              <Link to="/privacy" className="mr-3 underline">Privacy</Link>
              <Link to="/find-booking" className="underline">
                Find my booking
              </Link>
            </p>

            <p className="mt-4 text-xs text-muted-foreground">
              © {new Date().getFullYear()} {config.business_name}
            </p>
          </div>
        </div>
      </footer>

      {!onTrekPage && (
        <a
          href={whatsappLink(
            config.business_phone,
            'Hi TravelBuddy! I want to know about upcoming treks.'
          )}
          target="_blank"
          rel="noreferrer"
          className="fixed bottom-20 right-4 z-30 grid size-13 place-items-center rounded-full bg-whatsapp text-white shadow-paper xl:bottom-6"
          aria-label="Chat with us on WhatsApp"
        >
          <MessageCircle className="size-6" aria-hidden />
        </a>
      )}

      <nav
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur xl:hidden"
        aria-label="Mobile"
      >
        <div className="grid grid-cols-5">
          {NAV.map((n) => (
            <NavLink
              key={n.to}
              to={n.to}
              end={n.end}
              className={({ isActive }) =>
                cn(
                  'flex flex-col items-center gap-0.5 py-2 text-[11px] font-semibold',
                  isActive
                    ? 'text-heading'
                    : 'text-muted-foreground'
                )
              }
            >
              <n.icon className="size-5" aria-hidden />
              {n.label}
            </NavLink>
          ))}
        </div>
      </nav>

      <BackpackDrawer />
    </div>
  )
}
