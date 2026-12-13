import { useEffect } from 'react'
import { Link, Navigate, useLocation, useNavigate, type Location } from 'react-router'
import { toast } from '@primereact/ui/toaster'
import { AuthLayout } from '../features/auth/components/AuthLayout'
import { LoginForm } from '../features/auth/components/LoginForm'
import { useAuth } from '../features/auth/useAuth'
import type { Session } from '../features/auth/types'
import { ROUTES } from '../routes/paths'

interface LoginLocationState {
  /** Set by AuthGuard: where the user was headed. */
  from?: Location
  /** Set after signup or logout. */
  notice?: string
  email?: string
}

/** Where AuthGuard says the user was headed, or the home page. */
function redirectTarget(state: LoginLocationState | null): string {
  const from = state?.from
  return from && from.pathname !== ROUTES.login ? `${from.pathname}${from.search}${from.hash}` : ROUTES.home
}

export function LoginPage() {
  const { isAuthenticated, signIn } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const state = (location.state ?? null) as LoginLocationState | null
  const target = redirectTarget(state)
  const notice = state?.notice

  useEffect(() => {
    if (!notice) return
    toast.info({ title: 'Notice', description: notice })
    const { notice: _cleared, ...rest } = state ?? {}
    navigate(location.pathname, {
      replace: true,
      state: Object.keys(rest).length > 0 ? rest : null,
    })
  }, [notice, navigate, location.pathname, state])

  if (isAuthenticated()) {
    return <Navigate to={target} replace />
  }

  function handleSuccess(session: Session) {
    signIn(session)
    navigate(target, { replace: true })
  }

  return (
    <AuthLayout
      title="Log in"
      subtitle="Book and manage your event tickets."
      footer={
        <>
          New to incubyteEvents?{' '}
          <Link to={ROUTES.signup} className="font-semibold">
            Create an account
          </Link>
        </>
      }
    >
      <LoginForm onSuccess={handleSuccess} initialEmail={state?.email} />
    </AuthLayout>
  )
}
