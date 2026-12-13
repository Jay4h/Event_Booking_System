import type { LoginCredentials, SignupDetails } from './authApi'

/** Same rules as the backend, so the client never rejects input the server would accept. */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
export const MIN_PASSWORD_LENGTH = 8

export type FieldErrors<T> = Partial<Record<keyof T, string>>

export function hasErrors<T>(errors: FieldErrors<T>): boolean {
  return Object.values(errors).some(Boolean)
}

function emailError(email: string, emptyMessage: string): string | undefined {
  if (email.trim() === '') return emptyMessage
  if (!EMAIL_PATTERN.test(email.trim())) return 'Enter a valid email, like name@example.com'
  return undefined
}

/**
 * Checks login input before it is sent. Password length is deliberately not checked
 * here: the login form should not reveal the password policy.
 */
export function validateLogin({ email, password }: LoginCredentials): FieldErrors<LoginCredentials> {
  const errors: FieldErrors<LoginCredentials> = {}

  const emailMessage = emailError(email, 'Enter your email')
  if (emailMessage) errors.email = emailMessage

  if (password === '') errors.password = 'Enter your password'

  return errors
}

/** Checks signup input before it is sent, mirroring the backend's 400 rules. */
export function validateSignup({ name, email, password }: SignupDetails): FieldErrors<SignupDetails> {
  const errors: FieldErrors<SignupDetails> = {}

  if (name.trim() === '') errors.name = 'Enter your name'

  const emailMessage = emailError(email, 'Enter your email')
  if (emailMessage) errors.email = emailMessage

  if (password === '') {
    errors.password = 'Create a password'
  } else if (password.length < MIN_PASSWORD_LENGTH) {
    errors.password = `Use at least ${MIN_PASSWORD_LENGTH} characters`
  }

  return errors
}
