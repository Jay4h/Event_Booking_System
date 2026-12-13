import { Navigate, Route, Routes } from 'react-router'
import { AppLayout } from '../components/layout/AppLayout'
import { AdminGuard } from '../features/auth/AdminGuard'
import { AuthGuard } from '../features/auth/AuthGuard'
import { DashboardPage } from '../pages/DashboardPage'
import { LoginPage } from '../pages/LoginPage'
import { ManageEventsPage } from '../pages/ManageEventsPage'
import { MyBookingsPage } from '../pages/MyBookingsPage'
import { SignupPage } from '../pages/SignupPage'
import { ROUTES } from './paths'

export function AppRoutes() {
  return (
    <Routes>
      <Route path={ROUTES.login} element={<LoginPage />} />
      <Route path={ROUTES.signup} element={<SignupPage />} />

      <Route element={<AuthGuard />}>
        <Route element={<AppLayout />}>
          <Route path={ROUTES.dashboard} element={<DashboardPage />} />
          <Route path={ROUTES.bookings} element={<MyBookingsPage />} />
        </Route>
      </Route>

      <Route element={<AdminGuard />}>
        <Route element={<AppLayout />}>
          <Route path={ROUTES.manageEvents} element={<ManageEventsPage />} />
        </Route>
      </Route>

      <Route path={ROUTES.home} element={<Navigate to={ROUTES.dashboard} replace />} />
      <Route path="*" element={<Navigate to={ROUTES.home} replace />} />
    </Routes>
  )
}
