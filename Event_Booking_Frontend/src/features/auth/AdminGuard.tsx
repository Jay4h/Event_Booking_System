import { Navigate, Outlet, useLocation } from 'react-router'
import { ROUTES } from '../../routes/paths'
import { useAuth } from './useAuth'

/**
 * Route guard for admin-only pages. Navigation only: the backend still rejects
 * a non-admin with 403 on every admin request.
 * Signed-out visitors go to login; signed-in non-admins go to the dashboard.
 */
export function AdminGuard() {
  const { isAuthenticated, session } = useAuth()
  const location = useLocation()

  if (!isAuthenticated()) {
    return <Navigate to={ROUTES.login} replace state={{ from: location }} />
  }
  if (session?.user.role !== 'admin') {
    return <Navigate to={ROUTES.dashboard} replace />
  }
  return <Outlet />
}
