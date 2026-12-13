import { useRef, useState, type FormEvent } from 'react'
import { FormAlert } from '../../../components/ui/FormAlert'
import { useSingleFlight } from '../../../hooks/useSingleFlight'
import { getErrorMessage } from '../../../lib/apiClient'
import { formatMoney, seatsLabel, ticketsLabel } from '../../../lib/format'
import type { EventItem } from '../../events/types'
import { bookTickets } from '../bookingsApi'
import { ticketCountError } from '../ticketCount'
import type { BookingResult } from '../types'

const FEW_SEATS = 5

interface BookingPanelProps {
  event: EventItem
  token: string
  /** Called only after the API confirms the booking. */
  onBooked: (result: BookingResult, tickets: number) => void
  /** Puts the first control in focus when the panel opens in a dialog. */
  autoFocus?: boolean
}

/**
 * Ticket quantity, price summary and Book now (reference: Booking panel).
 * Used in the quick-book dialog and as the event details sidebar.
 * Sold-out and started events get a disabled action that does not look clickable.
 * One request at a time; nothing is shown as booked until the API confirms.
 */
export function BookingPanel({ event, token, onBooked, autoFocus = false }: BookingPanelProps) {
  const [count, setCount] = useState('1')
  const [fieldError, setFieldError] = useState<string | undefined>()
  const [formError, setFormError] = useState<string | null>(null)
  const [shownAt] = useState(() => Date.now())
  const inputRef = useRef<HTMLInputElement>(null)

  const seats = event.seatsAvailable
  const soldOut = seats === 0
  const started = new Date(event.startsAt).getTime() <= shownAt
  const quantity = Number(count)
  const quantityIsValid = ticketCountError(count, seats) === undefined

  const { run: book, isPending } = useSingleFlight(async (tickets: number) => {
    setFormError(null)
    try {
      const result = await bookTickets(token, event.id, tickets)
      onBooked(result, tickets)
      setCount('1')
    } catch (error) {
      setFormError(getErrorMessage(error))
    }
  })

  function changeCount(next: string) {
    setCount(next)
    setFieldError(undefined)
  }

  function step(delta: number) {
    const current = Number.isInteger(quantity) ? quantity : 1
    changeCount(String(Math.min(Math.max(current + delta, 1), Math.max(seats, 1))))
  }

  function handleSubmit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault()
    const error = ticketCountError(count, seats)
    if (error) {
      setFieldError(error)
      inputRef.current?.focus()
      return
    }
    void book(quantity)
  }

  const price = (
    <p>
      <span className={`text-2xl font-bold ${soldOut || started ? 'text-ink-muted' : ''}`}>{event.price === 0 ? 'Free' : formatMoney(event.price)}</span>
      {event.price > 0 && <span className="text-sm text-ink-secondary"> per ticket</span>}
    </p>
  )

  if (soldOut || started) {
    return (
      <div className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          {price}
          <p className="text-[13px] font-semibold text-ink-secondary">{started ? 'This event has started' : 'No seats left'}</p>
        </div>
        <button type="button" disabled className="btn btn-lg btn-unavailable w-full">
          {started ? 'Event started' : 'Sold out'}
        </button>
      </div>
    )
  }

  const seatsTone = seats <= FEW_SEATS ? 'text-warning' : 'text-success'
  const countId = `tickets-${event.id}`
  const errorId = `${countId}-error`

  return (
    <form noValidate onSubmit={handleSubmit} aria-busy={isPending} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        {price}
        <p className={`flex items-center gap-2 text-sm font-semibold ${seatsTone}`}>
          <span aria-hidden="true" className="size-2 rounded-full bg-current" />
          {seatsLabel(seats)} available
        </p>
      </div>

      <FormAlert message={formError} />

      <div className="flex flex-col gap-1.5 border-t border-divider pt-4">
        <div className="flex items-center justify-between gap-3">
          <label htmlFor={countId} className="text-sm font-semibold">
            Tickets
          </label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Remove one ticket"
              className="btn-icon"
              disabled={isPending || !Number.isInteger(quantity) || quantity <= 1}
              onClick={() => step(-1)}
            >
              −
            </button>
            <input
              ref={inputRef}
              id={countId}
              type="number"
              inputMode="numeric"
              min={1}
              max={seats}
              step={1}
              value={count}
              data-autofocus={autoFocus || undefined}
              readOnly={isPending}
              aria-invalid={fieldError ? true : undefined}
              aria-describedby={fieldError ? errorId : undefined}
              onChange={(changeEvent) => changeCount(changeEvent.target.value)}
              className="input h-10 w-16 px-1 text-center font-semibold [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            />
            <button
              type="button"
              aria-label="Add one ticket"
              className="btn-icon"
              disabled={isPending || (Number.isInteger(quantity) && quantity >= seats)}
              onClick={() => step(1)}
            >
              +
            </button>
          </div>
        </div>
        {fieldError && (
          <p id={errorId} className="field-error text-right">
            {fieldError}
          </p>
        )}
      </div>

      {quantityIsValid && (
        <dl className="flex flex-col gap-2 text-sm">
          {event.price > 0 && (
            <div className="flex justify-between gap-3">
              <dt className="text-ink-secondary">
                {formatMoney(event.price)} × {ticketsLabel(quantity)}
              </dt>
              <dd>{formatMoney(event.price * quantity)}</dd>
            </div>
          )}
          <div className="flex justify-between gap-3 border-t border-divider pt-2.5 text-base font-bold">
            <dt>Total</dt>
            <dd data-testid="booking-total">{event.price === 0 ? 'Free' : formatMoney(event.price * quantity)}</dd>
          </div>
        </dl>
      )}

      <button type="submit" className="btn btn-primary btn-lg w-full" aria-busy={isPending} disabled={isPending}>
        {isPending ? 'Booking…' : formError ? 'Try again' : 'Book now'}
      </button>
      <p className="text-center text-[13px] text-ink-secondary">You can cancel from My bookings until the event starts.</p>
    </form>
  )
}
