import { Link, Navigate, useLocation, useNavigate, type Location } from 'react-router'
import { AuthLayout } from '../features/auth/components/AuthLayout'
import { LoginForm } from '../features/auth/components/LoginForm'
import { useAuth } from '../features/auth/useAuth'
import type { Session } from '../features/auth/types'
import { ROUTES } from '../routes/paths'

interface LoginLocationState {
  /** Set by AuthGuard: where the user was headed. */
  from?: Location
  /** Set after signup. */
  notice?: string
  email?: string
}

/** Where AuthGuard says the user was headed, or the dashboard. */
function redirectTarget(state: LoginLocationState | null): string {
  const from = state?.from
  return from && from.pathname !== ROUTES.login ? `${from.pathname}${from.search}${from.hash}` : ROUTES.dashboard
}

export function LoginPage() {
  const { isAuthenticated, signIn } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const state = (location.state ?? null) as LoginLocationState | null
  const target = redirectTarget(state)

  if (isAuthenticated()) {
    return <Navigate to={target} replace />
  }

  function handleSuccess(session: Session) {
    signIn(session)
    navigate(target, { replace: true })
  }

  return (
    <AuthLayout title="Log in" subtitle="Welcome back. Sign in to book your next event.">
      {state?.notice && (
        <p role="status" className="mb-5 rounded-md border border-primary bg-surface px-4 py-3 text-sm text-ink">
          {state.notice}
        </p>
      )}
      <LoginForm onSuccess={handleSuccess} initialEmail={state?.email} />
      <p className="mt-6 text-center text-sm text-ink-muted">
        New here?{' '}
        <Link to={ROUTES.signup} className="font-medium text-link underline underline-offset-2">
          Create an account
        </Link>
      </p>
    </AuthLayout>
  )
}
