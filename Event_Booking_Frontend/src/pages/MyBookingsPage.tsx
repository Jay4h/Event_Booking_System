import { useEffect, useState } from 'react'
import { FormAlert } from '../components/ui/FormAlert'
import { useAuth } from '../features/auth/useAuth'
import { fetchMyBookings } from '../features/bookings/bookingsApi'
import { BookingCard } from '../features/bookings/components/BookingCard'
import type { BookingItem } from '../features/bookings/types'
import { getErrorMessage } from '../lib/apiClient'

type LoadState = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; bookings: BookingItem[] }

export function MyBookingsPage() {
  const { session } = useAuth()
  const token = session?.token
  const [state, setState] = useState<LoadState>({ status: 'loading' })

  useEffect(() => {
    if (!token) return
    let cancelled = false
    fetchMyBookings(token)
      .then((bookings) => {
        if (!cancelled) setState({ status: 'ready', bookings })
      })
      .catch((error: unknown) => {
        if (!cancelled) setState({ status: 'error', message: getErrorMessage(error) })
      })
    return () => {
      cancelled = true
    }
  }, [token])

  function replaceBooking(updated: BookingItem) {
    setState((current) =>
      current.status === 'ready'
        ? { ...current, bookings: current.bookings.map((booking) => (booking.id === updated.id ? updated : booking)) }
        : current,
    )
  }

  return (
    <main className="mx-auto max-w-4xl px-6 py-10">
      <h1 className="text-2xl font-semibold text-ink">My bookings</h1>

      <div className="mt-6">
        {state.status === 'loading' && <p className="text-ink-muted">Loading your bookings…</p>}
        {state.status === 'error' && <FormAlert message={state.message} />}
        {state.status === 'ready' && state.bookings.length === 0 && (
          <p className="rounded-lg border border-dashed border-line-strong p-6 text-center text-ink-muted">
            No bookings yet. Book an event from the dashboard.
          </p>
        )}
        {state.status === 'ready' && state.bookings.length > 0 && token && (
          <ul aria-label="My bookings" className="space-y-3">
            {state.bookings.map((booking) => (
              <li key={booking.id}>
                <BookingCard booking={booking} token={token} onCancelled={replaceBooking} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  )
}
