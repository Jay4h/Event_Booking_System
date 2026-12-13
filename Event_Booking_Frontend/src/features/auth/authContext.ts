import { createContext } from 'react'
import type { Session } from './types'

export interface AuthContextValue {
  session: Session | null
  /** Re-checks token expiry at call time, so a session that expires while open counts as signed out. */
  isAuthenticated: () => boolean
  signIn: (session: Session) => void
  signOut: () => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)
