import { isJwtExpired } from '../../lib/jwt'
import type { AuthUser, Session } from './types'

export const SESSION_STORAGE_KEY = 'eventBooking.session'

const USER_ROLES: readonly string[] = ['user', 'admin']

export function isAuthUser(value: unknown): value is AuthUser {
  if (typeof value !== 'object' || value === null) return false
  const user = value as Record<string, unknown>
  return (
    typeof user.id === 'string' &&
    typeof user.name === 'string' &&
    typeof user.email === 'string' &&
    typeof user.role === 'string' &&
    USER_ROLES.includes(user.role)
  )
}

export function isSession(value: unknown): value is Session {
  if (typeof value !== 'object' || value === null) return false
  const session = value as Record<string, unknown>
  return typeof session.token === 'string' && session.token !== '' && isAuthUser(session.user)
}

/** True when the session exists and its token has not expired. */
export function isSessionActive(session: Session | null, nowMs: number = Date.now()): session is Session {
  return session !== null && !isJwtExpired(session.token, nowMs)
}

/**
 * Returns the stored session if it is well-formed and unexpired.
 * Anything else (missing, corrupt, wrong shape, expired) is removed and treated as signed out.
 */
export function loadSession(): Session | null {
  const raw = localStorage.getItem(SESSION_STORAGE_KEY)
  if (raw === null) return null

  try {
    const parsed: unknown = JSON.parse(raw)
    if (isSession(parsed) && isSessionActive(parsed)) {
      return parsed
    }
  } catch {
    // Corrupt JSON falls through to clearing the entry.
  }

  clearSession()
  return null
}

export function saveSession(session: Session): void {
  localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session))
}

export function clearSession(): void {
  localStorage.removeItem(SESSION_STORAGE_KEY)
}
