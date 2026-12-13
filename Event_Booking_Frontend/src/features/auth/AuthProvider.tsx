import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { AuthContext, type AuthContextValue, type SignOutReason } from './authContext'
import { SESSION_STORAGE_KEY, clearSession, isSessionActive, loadSession, saveSession } from './sessionStorage'
import type { Session } from './types'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(loadSession)
  const [signOutReason, setSignOutReason] = useState<SignOutReason>(null)

  // Keep tabs in sync: signing in or out in one tab updates the others.
  useEffect(() => {
    function handleStorage(event: StorageEvent) {
      if (event.key === SESSION_STORAGE_KEY || event.key === null) {
        setSession(loadSession())
      }
    }
    window.addEventListener('storage', handleStorage)
    return () => window.removeEventListener('storage', handleStorage)
  }, [])

  const signIn = useCallback((next: Session) => {
    saveSession(next)
    setSignOutReason(null)
    setSession(next)
  }, [])

  const signOut = useCallback((reason: SignOutReason = null) => {
    clearSession()
    setSignOutReason(reason)
    setSession(null)
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({ session, isAuthenticated: () => isSessionActive(session), signOutReason, signIn, signOut }),
    [session, signOutReason, signIn, signOut],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
