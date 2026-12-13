import { Navigate, useLocation } from 'react-router'
import { ROUTES } from '../../routes/paths'
import { useAuth } from './useAuth'

export const LOGGED_OUT_NOTICE = "You've been logged out."

/**
 * Sends a signed-out visitor to login. The one place that decides how:
 * - after a deliberate Log out: show a notice and forget the page they were on,
 *   so logging in again starts fresh on the dashboard;
 * - otherwise (expired or missing session): remember the page, to return there after login.
 */
export function RedirectToLogin() {
  const { signOutReason } = useAuth()
  const location = useLocation()

  const state = signOutReason === 'logout' ? { notice: LOGGED_OUT_NOTICE } : { from: location }
  return <Navigate to={ROUTES.login} replace state={state} />
}
