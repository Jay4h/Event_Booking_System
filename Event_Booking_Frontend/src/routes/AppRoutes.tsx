import { Navigate, Route, Routes, useLocation } from 'react-router'
import { AppLayout } from '../components/layout/AppLayout'
import { AdminGuard } from '../features/auth/AdminGuard'
import { AuthGuard } from '../features/auth/AuthGuard'
import { EventDetailsPage } from '../pages/EventDetailsPage'
import { EventsSearchPage } from '../pages/EventsSearchPage'
import { LandingPage } from '../pages/LandingPage'
import { LoginPage } from '../pages/LoginPage'
import { ManageEventsPage } from '../pages/ManageEventsPage'
import { MyBookingsPage } from '../pages/MyBookingsPage'
import { SignupPage } from '../pages/SignupPage'
import { ROUTES } from './paths'

/** Old /dashboard links (with their filters) now open the Search events page. */
function DashboardRedirect() {
  const { search } = useLocation()
  return <Navigate to={`${ROUTES.events}${search}`} replace />
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path={ROUTES.login} element={<LoginPage />} />
      <Route path={ROUTES.signup} element={<SignupPage />} />

      <Route element={<AuthGuard />}>
        <Route element={<AppLayout />}>
          <Route path={ROUTES.home} element={<LandingPage />} />
          <Route path={ROUTES.events} element={<EventsSearchPage />} />
          <Route path={ROUTES.eventDetails} element={<EventDetailsPage />} />
          <Route path={ROUTES.bookings} element={<MyBookingsPage />} />
        </Route>
      </Route>

      <Route element={<AdminGuard />}>
        <Route element={<AppLayout />}>
          <Route path={ROUTES.manageEvents} element={<ManageEventsPage />} />
        </Route>
      </Route>

      <Route path={ROUTES.dashboard} element={<DashboardRedirect />} />
      <Route path="*" element={<Navigate to={ROUTES.home} replace />} />
    </Routes>
  )
}
