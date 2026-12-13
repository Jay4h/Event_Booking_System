import { Navigate, Route, Routes } from 'react-router'
import { AuthGuard } from '../features/auth/AuthGuard'
import { DashboardPage } from '../pages/DashboardPage'
import { LoginPage } from '../pages/LoginPage'
import { SignupPage } from '../pages/SignupPage'
import { ROUTES } from './paths'

export function AppRoutes() {
  return (
    <Routes>
      <Route path={ROUTES.login} element={<LoginPage />} />
      <Route path={ROUTES.signup} element={<SignupPage />} />

      <Route element={<AuthGuard />}>
        <Route path={ROUTES.dashboard} element={<DashboardPage />} />
      </Route>

      <Route path={ROUTES.home} element={<Navigate to={ROUTES.dashboard} replace />} />
      <Route path="*" element={<Navigate to={ROUTES.home} replace />} />
    </Routes>
  )
}
