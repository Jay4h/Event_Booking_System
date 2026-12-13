import { Outlet } from 'react-router'
import { AppFooter } from './AppFooter'
import { AppHeader } from './AppHeader'

/** Shell for every signed-in page. Always rendered inside AuthGuard or AdminGuard. Pages render their own <main>. */
export function AppLayout() {
  return (
    <div className="flex min-h-screen flex-col overflow-x-clip">
      <a href="#content" className="sr-only-focusable btn btn-primary fixed top-2 left-2 z-50">
        Skip to content
      </a>
      <AppHeader />
      <div id="content" className="flex-1">
        <Outlet />
      </div>
      <AppFooter />
    </div>
  )
}
