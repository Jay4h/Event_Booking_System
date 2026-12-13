import { createContext } from 'react'
import type { Session } from './types'

/** Why the user is signed out: they pressed Log out, or there was never/no longer a valid session. */
export type SignOutReason = 'logout' | null

export interface AuthContextValue {
  session: Session | null
  /** Re-checks token expiry at call time, so a session that expires while open counts as signed out. */
  isAuthenticated: () => boolean
  /** 'logout' after the user deliberately logged out in this tab; reset on sign-in. */
  signOutReason: SignOutReason
  signIn: (session: Session) => void
  /** Forgets the session. Pass 'logout' when the user chose to log out. */
  signOut: (reason?: SignOutReason) => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)
