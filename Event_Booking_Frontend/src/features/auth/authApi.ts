import { ApiError, apiRequest, postJson } from '../../lib/apiClient'
import { isAuthUser, isSession } from './sessionStorage'
import type { AuthUser, Session } from './types'

export interface LoginCredentials {
  email: string
  password: string
}

export interface SignupDetails {
  name: string
  email: string
  password: string
}

const UNEXPECTED_RESPONSE = 'Unexpected response from the server. Try again.'

/**
 * Logs in and returns the session to store.
 * @throws ApiError when the request fails or the response is not a valid session.
 */
export async function login(credentials: LoginCredentials): Promise<Session> {
  const data = await postJson('/api/auth/login', credentials)
  if (!isSession(data)) {
    throw new ApiError(502, UNEXPECTED_RESPONSE)
  }
  return { token: data.token, user: data.user }
}

/**
 * Creates an account and returns the new user. No token is issued; the user logs in next.
 * @throws ApiError when the request fails or the response has no valid user.
 */
export async function register(details: SignupDetails): Promise<AuthUser> {
  const data = await postJson('/api/auth/register', details)
  const user = (data as { user?: unknown } | null)?.user
  if (!isAuthUser(user)) {
    throw new ApiError(502, UNEXPECTED_RESPONSE)
  }
  return user
}

/** POST /api/auth/logout: revokes this token on the server so it can't be reused. */
export async function logout(token: string): Promise<void> {
  await apiRequest('POST', '/api/auth/logout', { token })
}
