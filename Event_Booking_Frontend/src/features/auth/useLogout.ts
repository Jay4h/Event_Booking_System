import { useSingleFlight } from '../../hooks/useSingleFlight'
import { logout } from './authApi'
import { useAuth } from './useAuth'

/** Revokes the token on the server, then signs out locally even if that request fails. */
export function useLogout() {
  const { session, signOut } = useAuth()
  return useSingleFlight(async () => {
    try {
      if (session) await logout(session.token)
    } catch {
      // A failed request must never keep the user signed in on this device.
    } finally {
      // The route guard then sends the user to login with a "logged out" notice (see RedirectToLogin).
      signOut('logout')
    }
  })
}
