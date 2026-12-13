import { NavLink } from 'react-router'
import { logout } from '../../features/auth/authApi'
import { useAuth } from '../../features/auth/useAuth'
import { useSingleFlight } from '../../hooks/useSingleFlight'
import { ROUTES } from '../../routes/paths'

function navLinkClass({ isActive }: { isActive: boolean }) {
  return [
    'rounded-md px-3 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
    isActive ? 'bg-canvas text-ink' : 'text-ink-muted hover:bg-canvas hover:text-ink',
  ].join(' ')
}

/** Header for signed-in pages: navigation, who is signed in, and Log out. */
export function AppHeader() {
  const { session, signOut } = useAuth()
  const isAdmin = session?.user.role === 'admin'

  // One logout at a time, however often the button is clicked.
  const { run: handleLogout, isPending } = useSingleFlight(async () => {
    try {
      // Revoke the token on the server so a copied token stops working too.
      if (session) await logout(session.token)
    } catch {
      // A failed request must never keep the user signed in on this device.
    } finally {
      // The route guard then sends the user to login with a "logged out" notice (see RedirectToLogin).
      signOut('logout')
    }
  })

  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-4xl flex-col gap-3 px-6 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <span className="text-lg font-semibold tracking-tight text-ink">EventPass</span>
          <nav aria-label="Main" className="flex flex-wrap gap-1">
            <NavLink to={ROUTES.dashboard} className={navLinkClass}>
              Dashboard
            </NavLink>
            <NavLink to={ROUTES.bookings} className={navLinkClass}>
              My bookings
            </NavLink>
            {isAdmin && (
              <NavLink to={ROUTES.manageEvents} className={navLinkClass}>
                Manage events
              </NavLink>
            )}
          </nav>
        </div>
        <div className="flex items-center gap-3">
          {session && <span className="text-sm text-ink-muted">{session.user.name}</span>}
          <button
            type="button"
            onClick={() => void handleLogout()}
            aria-busy={isPending}
            className="h-10 rounded-md border border-field-border bg-surface px-4 text-sm font-medium text-ink hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus aria-busy:cursor-progress"
          >
            {isPending ? 'Logging out…' : 'Log out'}
          </button>
        </div>
      </div>
    </header>
  )
}
