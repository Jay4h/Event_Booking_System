import { Outlet } from 'react-router'
import { AppHeader } from './AppHeader'

/** Shell for every signed-in page. Always rendered inside AuthGuard or AdminGuard. */
export function AppLayout() {
  return (
    <div className="min-h-screen">
      <AppHeader />
      <Outlet />
    </div>
  )
}
