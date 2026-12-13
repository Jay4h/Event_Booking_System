import { useCallback, useEffect, useId, useState, type KeyboardEvent } from 'react'
import { Link } from 'react-router'
import { StatePanel } from '../components/ui/StatePanel'
import { useAuth } from '../features/auth/useAuth'
import { fetchMyBookings } from '../features/bookings/bookingsApi'
import { BookingCard } from '../features/bookings/components/BookingCard'
import type { BookingItem } from '../features/bookings/types'
import { getErrorMessage } from '../lib/apiClient'
import { ROUTES } from '../routes/paths'

type LoadState = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; bookings: BookingItem[] }
type Tab = 'upcoming' | 'past'

/** My bookings (reference: My bookings artboard): Upcoming and Past tabs, cancel with confirmation. */
export function MyBookingsPage() {
  const { session } = useAuth()
  const token = session?.token
  const [state, setState] = useState<LoadState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)
  const [tab, setTab] = useState<Tab>('upcoming')
  const [loadedAt] = useState(() => Date.now())
  const tabsId = useId()

  useEffect(() => {
    if (!token) return
    let cancelled = false
    fetchMyBookings(token)
      .then((bookings) => {
        if (cancelled) return
        setState({ status: 'ready', bookings })
        const hasUpcoming = bookings.some((booking) => new Date(booking.event.startsAt).getTime() > loadedAt)
        if (!hasUpcoming && bookings.length > 0) {
          setTab('past')
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) setState({ status: 'error', message: getErrorMessage(error) })
      })
    return () => {
      cancelled = true
    }
  }, [token, attempt, loadedAt])

  const reload = useCallback(() => {
    setState({ status: 'loading' })
    setAttempt((current) => current + 1)
  }, [])

  function replaceBooking(updated: BookingItem) {
    setState((current) =>
      current.status === 'ready'
        ? { ...current, bookings: current.bookings.map((booking) => (booking.id === updated.id ? updated : booking)) }
        : current,
    )
  }

  const hasStarted = (booking: BookingItem) => new Date(booking.event.startsAt).getTime() <= loadedAt
  const bookings = state.status === 'ready' ? state.bookings : []
  const upcoming = bookings.filter((booking) => !hasStarted(booking))
  const past = bookings.filter(hasStarted)
  const shown = tab === 'upcoming' ? upcoming : past

  function handleTabKey(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      const next: Tab = tab === 'upcoming' ? 'past' : 'upcoming'
      setTab(next)
      document.getElementById(`${tabsId}-${next}`)?.focus()
    }
  }

  const tabButton = (value: Tab, label: string, count: number) => (
    <button
      id={`${tabsId}-${value}`}
      role="tab"
      type="button"
      aria-selected={tab === value}
      aria-controls={`${tabsId}-panel`}
      tabIndex={tab === value ? 0 : -1}
      onClick={() => setTab(value)}
      onKeyDown={handleTabKey}
      className={`-mb-px h-11 cursor-pointer border-b-2 px-0.5 text-[15px] ${
        tab === value ? 'border-brand font-semibold text-brand' : 'border-transparent font-medium text-ink-secondary hover:text-ink'
      }`}
    >
      {label} ({count})
    </button>
  )

  return (
    <main className="mx-auto flex w-full max-w-[1040px] flex-col gap-5 px-4 pt-8 pb-14 sm:px-10">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl leading-tight font-bold tracking-[-0.015em] sm:text-[1.875rem]">My bookings</h1>
        <p className="text-ink-secondary">Confirmed bookings can be cancelled any time before the event starts.</p>
      </div>

      {state.status === 'loading' && (
        <section aria-label="Loading bookings" aria-busy="true" className="flex flex-col gap-4">
          {[0, 1, 2].map((index) => (
            <div key={index} className="h-[122px] animate-pulse rounded-xl border border-divider bg-skeleton/50 motion-reduce:animate-none" />
          ))}
        </section>
      )}

      {state.status === 'error' && (
        <StatePanel
          tone="error"
          icon="alert"
          title="We couldn’t load your bookings"
          message={state.message}
          action={
            <button type="button" className="btn btn-primary" onClick={reload}>
              Try again
            </button>
          }
        />
      )}

      {state.status === 'ready' && token && (
        <>
          {past.length > 0 && (
            <div role="tablist" aria-label="Bookings" className="flex gap-6 border-b border-line">
              {tabButton('upcoming', 'Upcoming', upcoming.length)}
              {tabButton('past', 'Past', past.length)}
            </div>
          )}

          <div id={`${tabsId}-panel`} role="tabpanel" aria-labelledby={`${tabsId}-${tab}`}>
            {shown.length === 0 ? (
              <StatePanel
                icon="ticket"
                title={tab === 'upcoming' ? 'No upcoming bookings' : 'No past bookings'}
                message={tab === 'upcoming' ? 'Tickets you book will show up here.' : 'Bookings for events that have started will show up here.'}
                action={
                  tab === 'upcoming' ? (
                    <Link to={ROUTES.events} className="btn btn-primary">
                      Explore events
                    </Link>
                  ) : undefined
                }
              />
            ) : (
              <ul aria-label={tab === 'upcoming' ? 'Upcoming bookings' : 'Past bookings'} className="flex flex-col gap-4">
                {shown.map((booking) => (
                  <li key={booking.id}>
                    <BookingCard booking={booking} token={token} eventHasStarted={hasStarted(booking)} onCancelled={replaceBooking} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </main>
  )
}
