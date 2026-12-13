import { Link, Navigate, useNavigate } from 'react-router'
import { AuthLayout } from '../features/auth/components/AuthLayout'
import { SignupForm } from '../features/auth/components/SignupForm'
import { useAuth } from '../features/auth/useAuth'
import type { AuthUser } from '../features/auth/types'
import { ROUTES } from '../routes/paths'

/** Read by LoginPage to show a confirmation and pre-fill the email. */
interface LoginNoticeState {
  notice: string
  email: string
}

export function SignupPage() {
  const { isAuthenticated } = useAuth()
  const navigate = useNavigate()

  if (isAuthenticated()) {
    return <Navigate to={ROUTES.dashboard} replace />
  }

  function handleSuccess(user: AuthUser) {
    // Signup issues no token, so the new user logs in next.
    const state: LoginNoticeState = { notice: 'Account created. Log in to continue.', email: user.email }
    navigate(ROUTES.login, { replace: true, state })
  }

  return (
    <AuthLayout title="Create your account" subtitle="Sign up to start booking events.">
      <SignupForm onSuccess={handleSuccess} />
      <p className="mt-6 text-center text-sm text-ink-muted">
        Already have an account?{' '}
        <Link to={ROUTES.login} className="font-medium text-link underline underline-offset-2">
          Log in
        </Link>
      </p>
    </AuthLayout>
  )
}
