export const ROUTES = {
  home: '/',
  login: '/login',
  signup: '/signup',
  /** Old events page; redirects to `events` with its query string. */
  dashboard: '/dashboard',
  events: '/events',
  eventDetails: '/events/:id',
  bookings: '/bookings',
  manageEvents: '/admin/events',
} as const

/** Path to one event's details page. */
export function eventPath(id: string): string {
  return `/events/${encodeURIComponent(id)}`
}
