import { Link } from 'react-router'
import { useAuth } from '../../features/auth/useAuth'
import { ROUTES } from '../../routes/paths'
import { Logo } from '../ui/Logo'

const YEAR = new Date().getFullYear()

const linkClass = 'text-sm text-ink-secondary no-underline hover:text-ink'

/** Site footer: brand and tagline, grouped links (Discover, Account), and a bottom bar with the copyright. */
export function AppFooter() {
  const { session } = useAuth()
  const isAdmin = session?.user.role === 'admin'

  return (
    <footer className="border-t border-line bg-surface-2">
      <div className="page-container grid gap-8 py-10 sm:grid-cols-[2fr_1fr_1fr]">
        <div className="flex max-w-xs flex-col gap-2.5">
          <Logo className="h-[26px] w-auto self-start" />
          <p className="text-sm text-ink-secondary">Find, book and manage tickets for concerts, conferences, matches and plays.</p>
        </div>
        <nav aria-label="Discover" className="flex flex-col gap-2.5">
          <h2 className="text-xs font-bold tracking-wide text-ink uppercase">Discover</h2>
          <Link to={ROUTES.home} className={linkClass}>
            Home
          </Link>
          <Link to={ROUTES.events} className={linkClass}>
            Search events
          </Link>
          <Link to={`${ROUTES.events}?price=free`} className={linkClass}>
            Free events
          </Link>
        </nav>
        <nav aria-label="Account" className="flex flex-col gap-2.5">
          <h2 className="text-xs font-bold tracking-wide text-ink uppercase">Your account</h2>
          <Link to={ROUTES.bookings} className={linkClass}>
            My bookings
          </Link>
          {isAdmin && (
            <Link to={ROUTES.manageEvents} className={linkClass}>
              Manage events
            </Link>
          )}
        </nav>
      </div>
      <div className="border-t border-line">
        <div className="page-container flex flex-wrap items-center justify-between gap-2 py-4 text-[13px] text-ink-muted">
          <p>© {YEAR} incubyteEvents</p>
          <p>Seats are held only once your booking is confirmed.</p>
        </div>
      </div>
    </footer>
  )
}
