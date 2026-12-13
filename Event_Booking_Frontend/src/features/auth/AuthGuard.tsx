import { Outlet } from 'react-router'
import { RedirectToLogin } from './RedirectToLogin'
import { useAuth } from './useAuth'

/**
 * Route guard for pages that need a signed-in user. Navigation only: the backend
 * still verifies the token on every protected request.
 */
export function AuthGuard() {
  const { isAuthenticated } = useAuth()

  if (!isAuthenticated()) {
    return <RedirectToLogin />
  }
  return <Outlet />
}
