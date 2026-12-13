import { FormAlert } from '../components/ui/FormAlert'
import { useAuth } from '../features/auth/useAuth'
import { BookingForm } from '../features/bookings/components/BookingForm'
import { EventList } from '../features/events/components/EventList'
import { useUpcomingEvents } from '../features/events/useUpcomingEvents'

/** Signed-in home: upcoming events, each bookable. Navigation and Log out live in AppHeader. */
export function DashboardPage() {
  const { session } = useAuth()
  const { events, setEvents, state } = useUpcomingEvents(session?.token)

  function updateSeats(eventId: string, seatsAvailable: number) {
    setEvents((current) => current.map((event) => (event.id === eventId ? { ...event, seatsAvailable } : event)))
  }

  return (
    <main className="mx-auto max-w-4xl px-6 py-10">
      <h1 className="text-2xl font-semibold text-ink">Dashboard</h1>
      {session && <p className="mt-1 text-ink-muted">Signed in as {session.user.name}</p>}

      <section aria-labelledby="upcoming-heading" className="mt-10">
        <h2 id="upcoming-heading" className="text-lg font-semibold text-ink">
          Upcoming events
        </h2>
        <div className="mt-4">
          {state.status === 'loading' && <p className="text-ink-muted">Loading events…</p>}
          {state.status === 'error' && <FormAlert message={state.message} />}
          {state.status === 'ready' && session && (
            <EventList
              events={events}
              label="Upcoming events"
              emptyMessage="No upcoming events right now. Check back soon."
              renderActions={(event) => (
                <BookingForm
                  event={event}
                  token={session.token}
                  onBooked={(seatsAvailable) => updateSeats(event.id, seatsAvailable)}
                />
              )}
            />
          )}
        </div>
      </section>
    </main>
  )
}
