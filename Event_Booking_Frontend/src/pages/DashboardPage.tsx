import { Link } from 'react-router'
import { FormAlert } from '../components/ui/FormAlert'
import { useAuth } from '../features/auth/useAuth'
import { EventList } from '../features/events/components/EventList'
import { useUpcomingEvents } from '../features/events/useUpcomingEvents'
import { ROUTES } from '../routes/paths'

/** Signed-in home: upcoming events for everyone, plus a manage link for admins only. */
export function DashboardPage() {
  const { session } = useAuth()
  const { events, state } = useUpcomingEvents(session?.token)
  const isAdmin = session?.user.role === 'admin'

  return (
    <main className="mx-auto max-w-4xl px-6 py-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-ink">Dashboard</h1>
          {session && <p className="mt-1 text-ink-muted">Signed in as {session.user.name}</p>}
        </div>
        {isAdmin && (
          <Link
            to={ROUTES.manageEvents}
            className="inline-flex h-11 items-center justify-center rounded-md bg-primary px-5 font-medium text-on-primary hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            Manage events
          </Link>
        )}
      </div>

      <section aria-labelledby="upcoming-heading" className="mt-10">
        <h2 id="upcoming-heading" className="text-lg font-semibold text-ink">
          Upcoming events
        </h2>
        <div className="mt-4">
          {state.status === 'loading' && <p className="text-ink-muted">Loading events…</p>}
          {state.status === 'error' && <FormAlert message={state.message} />}
          {state.status === 'ready' && (
            <EventList events={events} label="Upcoming events" emptyMessage="No upcoming events right now. Check back soon." />
          )}
        </div>
      </section>
    </main>
  )
}
