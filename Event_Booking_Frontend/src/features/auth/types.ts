export type UserRole = 'user' | 'admin'

/** The public user fields returned by the API. */
export interface AuthUser {
  id: string
  name: string
  email: string
  role: UserRole
}

/** What the browser keeps after a successful login. */
export interface Session {
  token: string
  user: AuthUser
}
