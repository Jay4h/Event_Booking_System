import { useState } from 'react'
import { Link } from 'react-router'
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog'
import { FormAlert } from '../../../components/ui/FormAlert'
import { categoryIcon } from '../../../components/ui/categoryIcon'
import { MediaPlaceholder } from '../../../components/ui/StatePanel'
import { ApiError, getErrorMessage } from '../../../lib/apiClient'
import { formatEventWhen, formatMoney, formatShortDate, ticketsLabel } from '../../../lib/format'
import { eventPath } from '../../../routes/paths'
import { useSeatsUpdater } from '../../events/eventQueries'
import { cancelBooking } from '../bookingsApi'
import type { BookingItem } from '../types'

interface BookingCardProps {
  booking: BookingItem
  token: string
  /** Whether the event has already started (decided by the page, once, when it loads). */
  eventHasStarted: boolean
  /** Called with the updated booking after the API confirms the cancellation. */
  onCancelled: (booking: BookingItem) => void
}

/**
 * One booking row (reference: My bookings): photo, status badge, date, title,
 * venue · tickets · total · booked on. Confirmed bookings for events that haven't started
 * can be cancelled once, after confirming in a dialog.
 */
export function BookingCard({ booking, token, eventHasStarted, onCancelled }: BookingCardProps) {
  const updateSeats = useSeatsUpdater()
  const [error, setError] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
  const isConfirmed = booking.status === 'confirmed'
  const canCancel = isConfirmed && !eventHasStarted
  const muted = !isConfirmed

  async function cancel() {
    setError(null)
    try {
      const result = await cancelBooking(token, booking.id)
      // The freed seats show up on the search and event pages without waiting for a refetch.
      if (result.seatsAvailable !== null) updateSeats(booking.event.id, result.seatsAvailable)
      onCancelled(result.booking)
    } catch (cancelError) {
      if (cancelError instanceof ApiError && cancelError.status === 409) {
        onCancelled({
          ...booking,
          status: 'cancelled',
          cancelledAt: booking.cancelledAt ?? new Date().toISOString(),
        })
        return
      }
      setError(getErrorMessage(cancelError))
    }
  }

  return (
    <article
      className={`flex flex-wrap items-center gap-x-5 gap-y-4 rounded-xl border p-4 ${muted ? 'border-divider bg-surface-2' : 'border-line bg-surface'}`}
    >
      {booking.event.image ? (
        <img
          src={booking.event.image}
          alt=""
          className={`aspect-video w-full shrink-0 rounded-lg bg-media object-cover sm:w-40 ${muted ? 'opacity-60' : ''}`}
        />
      ) : (
        <MediaPlaceholder icon={categoryIcon(booking.event.category)} className={`aspect-video w-full shrink-0 rounded-lg sm:w-40 ${muted ? 'opacity-60' : ''}`} />
      )}

      <div className="flex min-w-0 flex-[1_1_300px] flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`badge ${isConfirmed ? 'badge-confirmed' : 'badge-neutral'}`}>{isConfirmed ? 'Confirmed' : 'Cancelled'}</span>
          <span className={`text-[13px] font-semibold ${muted ? 'text-ink-secondary' : 'text-brand'}`}>{formatEventWhen(booking.event.startsAt)}</span>
        </div>
        <h2 className={`text-[1.0625rem] font-semibold ${muted ? 'text-ink-strong' : ''}`}>
          {canCancel ? (
            <Link to={eventPath(booking.event.id)} className="text-ink no-underline hover:text-brand-hover">
              {booking.event.name}
            </Link>
          ) : (
            booking.event.name
          )}
        </h2>
        <p className="text-[13px] text-ink-secondary">
          {booking.event.venue}
          {booking.tickets !== null ? ` · ${ticketsLabel(booking.tickets)}` : ''} ·{' '}
          <strong className={muted ? 'font-normal' : 'text-ink'}>{formatMoney(booking.totalPrice)}</strong>
          {' · '}
          {isConfirmed ? `Booked ${formatShortDate(booking.bookedAt)}` : `Cancelled ${formatShortDate(booking.cancelledAt ?? booking.bookedAt)}`}
        </p>
        {error && (
          <div className="mt-2">
            <FormAlert message={error} />
          </div>
        )}
      </div>

      {canCancel && (
        <button type="button" className="btn btn-danger-outline" onClick={() => setConfirming(true)}>
          Cancel booking
        </button>
      )}
      {isConfirmed && eventHasStarted && <p className="max-w-40 text-[13px] text-ink-secondary">Event has started, so it can’t be cancelled.</p>}

      {confirming && (
        <ConfirmDialog
          title="Cancel this booking?"
          description={
            booking.tickets !== null
              ? `${booking.event.name} · ${ticketsLabel(booking.tickets)}. Your seats go back on sale and the booking can’t be restored.`
              : `${booking.event.name}. Your seats go back on sale and the booking can’t be restored.`
          }
          cancelLabel="Keep booking"
          confirmLabel="Cancel booking"
          pendingLabel="Cancelling…"
          onConfirm={cancel}
          onClose={() => setConfirming(false)}
        />
      )}
    </article>
  )
}
