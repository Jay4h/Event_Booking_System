import { Navigate, Outlet, useLocation } from 'react-router'
import { ROUTES } from '../../routes/paths'
import { useAuth } from './useAuth'

/**
 * Route guard for pages that need a signed-in user. Navigation only: the backend
 * still verifies the token on every protected request.
 * Signed-out users are sent to login, remembering where they were headed.
 */
export function AuthGuard() {
  const { isAuthenticated } = useAuth()
  const location = useLocation()

  if (!isAuthenticated()) {
    return <Navigate to={ROUTES.login} replace state={{ from: location }} />
  }
  return <Outlet />
}
