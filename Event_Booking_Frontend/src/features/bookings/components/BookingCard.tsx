import { useState } from 'react'
import { FormAlert } from '../../../components/ui/FormAlert'
import { useSingleFlight } from '../../../hooks/useSingleFlight'
import { getErrorMessage } from '../../../lib/apiClient'
import { cancelBooking } from '../bookingsApi'
import { ticketsLabel } from '../ticketCount'
import type { BookingItem } from '../types'

const dateFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

function formatMoney(amount: number): string {
  return amount.toLocaleString(undefined, { maximumFractionDigits: 2 })
}

interface BookingCardProps {
  booking: BookingItem
  token: string
  /** Called with the updated booking after a successful cancellation. */
  onCancelled: (booking: BookingItem) => void
}

/** One booking with its status. Confirmed bookings for events that haven't started can be cancelled once. */
export function BookingCard({ booking, token, onCancelled }: BookingCardProps) {
  const [error, setError] = useState<string | null>(null)
  const isConfirmed = booking.status === 'confirmed'
  // Read the clock once per card, not on every render. The server still rejects a late cancellation.
  const [shownAt] = useState(() => Date.now())
  const eventHasStarted = new Date(booking.event.startsAt).getTime() <= shownAt
  const canCancel = isConfirmed && !eventHasStarted

  const { run: cancel, isPending } = useSingleFlight(async () => {
    setError(null)
    try {
      const result = await cancelBooking(token, booking.id)
      onCancelled(result.booking)
    } catch (cancelError) {
      setError(getErrorMessage(cancelError))
    }
  })

  function handleCancel() {
    if (isPending) return
    if (!window.confirm(`Cancel your ${ticketsLabel(booking.tickets)} for "${booking.event.name}"? Your seats will be released.`)) return
    void cancel()
  }

  return (
    <article className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-5 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg font-semibold text-ink">{booking.event.name}</h2>
          <span
            className={
              isConfirmed
                ? 'rounded-full border border-primary px-2.5 py-0.5 text-xs font-medium text-link'
                : 'rounded-full border border-field-border px-2.5 py-0.5 text-xs font-medium text-ink-muted'
            }
          >
            {isConfirmed ? 'Confirmed' : 'Cancelled'}
          </span>
        </div>
        <dl className="mt-2 grid gap-x-4 gap-y-1 text-sm text-ink-muted sm:grid-cols-2">
          <div>
            <dt className="sr-only">When</dt>
            <dd>
              <time dateTime={booking.event.startsAt}>{dateFormatter.format(new Date(booking.event.startsAt))}</time>
            </dd>
          </div>
          <div>
            <dt className="sr-only">Venue</dt>
            <dd>{booking.event.venue}</dd>
          </div>
          <div>
            <dt className="sr-only">Tickets</dt>
            <dd>{ticketsLabel(booking.tickets)}</dd>
          </div>
          <div>
            <dt className="sr-only">Total</dt>
            <dd>Total: {formatMoney(booking.totalPrice)}</dd>
          </div>
        </dl>
        {error && (
          <div className="mt-3">
            <FormAlert message={error} />
          </div>
        )}
      </div>
      {canCancel && (
        <button
          type="button"
          aria-busy={isPending}
          onClick={handleCancel}
          className="h-10 shrink-0 rounded-md border border-danger bg-surface px-4 text-sm font-medium text-danger hover:bg-danger-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus aria-busy:cursor-progress"
        >
          {isPending ? 'Cancelling…' : 'Cancel booking'}
        </button>
      )}
    </article>
  )
}
