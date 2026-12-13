import { Button } from '@primereact/ui/button'
import { Link, useParams } from 'react-router'
import { categoryIcon } from '../components/ui/categoryIcon'
import { Icon, type IconName } from '../components/ui/Icon'
import { MediaPlaceholder, StatePanel } from '../components/ui/StatePanel'
import { useAuth } from '../features/auth/useAuth'
import { BookingPanel } from '../features/bookings/components/BookingPanel'
import { useBookingToast } from '../features/bookings/useBookingToast'
import { useEvent, useSeatsUpdater } from '../features/events/eventQueries'
import { ApiError } from '../lib/apiClient'
import { formatEventWhenLong } from '../lib/format'
import { ROUTES } from '../routes/paths'

function DetailRow({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3.5">
      <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-divider bg-surface-2 text-brand">
        <Icon name={icon} size={18} />
      </span>
      <div className="min-w-0">
        <dt className="text-[13px] text-ink-secondary">{label}</dt>
        <dd className="font-semibold break-words">{value}</dd>
      </div>
    </div>
  )
}

/**
 * Event details with the booking panel as a sticky sidebar (reference: Event details).
 * The event is loaded on its own (GET /api/events/:id) through React Query, so arriving from a
 * search page reuses nothing stale and seat counts update everywhere after a booking.
 */
export function EventDetailsPage() {
  const { id } = useParams<{ id: string }>()
  const { session } = useAuth()
  const { data: event, isPending, error, refetch } = useEvent(id ?? '')
  const updateSeats = useSeatsUpdater()
  const announceBooking = useBookingToast()
  const notFound = error instanceof ApiError && error.status === 404

  if (isPending) {
    return (
      <main className="page-container pt-5 pb-14">
        <section aria-label="Loading event" aria-busy="true" className="flex flex-col gap-6">
          <div className="aspect-[2/1] w-full animate-pulse rounded-xl bg-skeleton motion-reduce:animate-none lg:max-w-[calc(100%-420px)]" />
          <div className="h-8 w-1/2 rounded bg-skeleton" />
        </section>
      </main>
    )
  }

  if (error && !notFound) {
    return (
      <main className="page-container pt-8 pb-14">
        <StatePanel
          tone="error"
          icon="alert"
          title="We couldn’t load this event"
          message="Check your connection and try again."
          action={
            <Button type="button" size="small" onClick={() => void refetch()}>
              Try again
            </Button>
          }
        />
      </main>
    )
  }

  if (!event) {
    return (
      <main className="page-container pt-8 pb-14">
        <StatePanel
          icon="calendar"
          title="Event not found"
          message="It may have been removed, or the link is wrong."
          action={
            <Link to={ROUTES.events} className="btn btn-primary">
              Search events
            </Link>
          }
        />
      </main>
    )
  }

  return (
    <main className="page-container flex flex-col gap-4 pt-5 pb-14">
      <nav aria-label="Breadcrumb" className="text-[13px] text-ink-secondary">
        <ol className="flex flex-wrap items-center gap-1.5">
          <li>
            <Link to={ROUTES.events} className="text-ink-secondary underline-offset-2 hover:underline">
              Events
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li>
            <Link
              to={`${ROUTES.events}?category=${encodeURIComponent(event.category)}`}
              className="text-ink-secondary underline-offset-2 hover:underline"
            >
              {event.category}
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="text-ink">
            {event.name}
          </li>
        </ol>
      </nav>

      <div className="flex flex-col gap-10 lg:flex-row lg:items-start">
        <article className="flex min-w-0 flex-1 flex-col gap-6">
          {event.image ? (
            <img src={event.image} alt={event.name} className="aspect-[2/1] w-full rounded-xl bg-media object-cover" />
          ) : (
            <MediaPlaceholder icon={categoryIcon(event.category)} className="aspect-[2/1] w-full rounded-xl" />
          )}
          <div className="flex flex-col gap-2">
            <span className="badge badge-neutral self-start px-2 py-0.5">{event.category}</span>
            <h1 className="text-2xl leading-tight font-bold tracking-[-0.015em] sm:text-[1.875rem]">{event.name}</h1>
          </div>
          <dl className="flex flex-col gap-3.5">
            <DetailRow icon="calendar" label="Date and time" value={formatEventWhenLong(event.startsAt)} />
            <DetailRow icon="pin" label="Venue" value={event.venue} />
            <DetailRow icon="hash" label="Event code" value={event.code} />
          </dl>
        </article>

        <aside
          aria-labelledby="book-heading"
          className="card flex flex-col gap-4 p-6 shadow-panel lg:sticky lg:top-[92px] lg:w-[380px] lg:shrink-0"
        >
          <h2 id="book-heading" className="sr-only">
            Book tickets
          </h2>
          {session && (
            <BookingPanel
              event={event}
              token={session.token}
              onBooked={(result, tickets) => {
                if (result.seatsAvailable !== null) updateSeats(event.id, result.seatsAvailable)
                announceBooking(event.name, tickets)
              }}
            />
          )}
        </aside>
      </div>
    </main>
  )
}
