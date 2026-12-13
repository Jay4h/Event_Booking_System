import { Button } from '@primereact/ui/button'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, NavLink } from 'react-router'
import { useAuth } from '../../features/auth/useAuth'
import { ROUTES } from '../../routes/paths'
import { Icon } from '../ui/Icon'
import { Logo } from '../ui/Logo'
import { useLogout } from '../../features/auth/useLogout'
import { AccountMenu } from './AccountMenu'

function navLinkClass({ isActive }: { isActive: boolean }) {
  return [
    'rounded-lg px-3 py-2 text-sm no-underline transition-colors',
    isActive ? 'font-semibold text-brand hover:text-brand' : 'font-medium text-ink-secondary hover:bg-surface-2 hover:text-ink',
  ].join(' ')
}

/**
 * Sticky header for signed-in pages: logo, main navigation and the account menu.
 * Searching happens on the landing hero and the Search events page, not here.
 * On phones the navigation moves into a menu button.
 */
export function AppHeader() {
  const { session } = useAuth()
  const isAdmin = session?.user.role === 'admin'
  const [mobileOpen, setMobileOpen] = useState(false)
  const menuButtonRef = useRef<HTMLButtonElement>(null)

  // Escape closes the phone menu and returns focus to its button, like the account menu.
  useEffect(() => {
    if (!mobileOpen) return
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      setMobileOpen(false)
      menuButtonRef.current?.focus()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [mobileOpen])
  const closeMobile = () => setMobileOpen(false)
  const navLinks = (
    <>
      <NavLink to={ROUTES.home} end className={navLinkClass} onClick={closeMobile}>
        Home
      </NavLink>
      <NavLink to={ROUTES.events} end className={navLinkClass} onClick={closeMobile}>
        Search events
      </NavLink>
      <NavLink to={ROUTES.bookings} className={navLinkClass} onClick={closeMobile}>
        My bookings
      </NavLink>
      {isAdmin && (
        <NavLink to={ROUTES.manageEvents} className={navLinkClass} onClick={closeMobile}>
          Manage events
        </NavLink>
      )}
    </>
  )

  return (
    <header className="sticky top-0 z-20 border-b border-line bg-surface">
      <div className="page-container flex min-h-[60px] items-center gap-x-6 gap-y-3 md:min-h-[68px]">
        <Link to={ROUTES.home} aria-label="incubyteEvents home" className="flex shrink-0 items-center">
          <Logo decorative className="h-6 w-auto md:h-[30px]" />
        </Link>

        <div className="ml-auto hidden items-center gap-2 md:flex">
          <nav aria-label="Main" className="flex items-center gap-2">
            {navLinks}
          </nav>

          <AccountMenu />
        </div>

        <button
          ref={menuButtonRef}
          type="button"
          aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={mobileOpen}
          aria-controls="mobile-menu"
          onClick={() => setMobileOpen((current) => !current)}
          className="ml-auto inline-flex size-11 cursor-pointer items-center justify-center rounded-lg text-ink hover:bg-surface-2 md:hidden"
        >
          <Icon name={mobileOpen ? 'close' : 'menu'} size={22} />
        </button>
      </div>

      {mobileOpen && (
        <MobileMenu navLinks={navLinks} />
      )}
    </header>
  )
}

/** Phone menu: navigation, account and Log out. */
function MobileMenu({ navLinks }: { navLinks: ReactNode }) {
  const { session } = useAuth()
  const { run: handleLogout, isPending } = useLogout()

  return (
    <div id="mobile-menu" className="border-t border-divider bg-surface md:hidden">
      <div className="page-container flex flex-col gap-3 py-4">
        <nav aria-label="Mobile" className="flex flex-col">
          {navLinks}
        </nav>
        {session && (
          <div className="flex items-center justify-between gap-3 border-t border-divider pt-3">
            <div className="flex min-w-0 flex-col">
              <span className="truncate font-semibold">{session.user.name}</span>
              <span className="truncate text-[13px] text-ink-secondary">{session.user.email}</span>
            </div>
            <Button type="button" size="small" severity="secondary" variant="outlined" aria-busy={isPending} onClick={() => void handleLogout()}>
              {isPending ? 'Logging out…' : 'Log out'}
            </Button>
          </div>
        )}
      </div>
    </div>
  )
}
