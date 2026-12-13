import { useRef, useState, type FormEvent } from 'react'
import { FormAlert } from '../../../components/ui/FormAlert'
import { TextField } from '../../../components/ui/TextField'
import { useSingleFlight } from '../../../hooks/useSingleFlight'
import { getErrorMessage } from '../../../lib/apiClient'
import type { EventItem } from '../../events/types'
import { bookTickets } from '../bookingsApi'
import { ticketCountError, ticketsLabel } from '../ticketCount'

interface BookingFormProps {
  event: EventItem
  token: string
  /** Called with the seats left after a successful booking. */
  onBooked: (seatsAvailable: number) => void
}

/** Compact "how many tickets" form shown on each upcoming event. One request at a time. */
export function BookingForm({ event, token, onBooked }: BookingFormProps) {
  const [count, setCount] = useState('1')
  const [fieldError, setFieldError] = useState<string | undefined>()
  const [formError, setFormError] = useState<string | null>(null)
  const [confirmation, setConfirmation] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const { run: book, isPending } = useSingleFlight(async (ticketCount: number) => {
    setFormError(null)
    setConfirmation(null)
    try {
      const { seatsAvailable } = await bookTickets(token, event.id, ticketCount)
      if (seatsAvailable !== null) onBooked(seatsAvailable)
      setConfirmation(`Booked ${ticketsLabel(ticketCount)} for ${event.name}.`)
      setCount('1')
    } catch (error) {
      setFormError(getErrorMessage(error))
    }
  })

  if (event.seatsAvailable === 0) {
    return <p className="rounded-md bg-canvas px-3 py-2 text-sm font-medium text-ink-muted">Sold out</p>
  }

  function handleSubmit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault()
    const error = ticketCountError(count, event.seatsAvailable)
    if (error) {
      setFieldError(error)
      inputRef.current?.focus()
      return
    }
    void book(Number(count))
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="w-full space-y-3 sm:w-56">
      <FormAlert message={formError} />
      {confirmation && (
        <p role="status" className="rounded-md border border-primary bg-surface px-3 py-2 text-sm text-ink">
          {confirmation}
        </p>
      )}
      <TextField
        ref={inputRef}
        label="Tickets"
        type="number"
        inputMode="numeric"
        min={1}
        max={event.seatsAvailable}
        step={1}
        value={count}
        error={fieldError}
        onChange={(changeEvent) => {
          setCount(changeEvent.target.value)
          setFieldError(undefined)
        }}
      />
      <button
        type="submit"
        aria-busy={isPending}
        className="h-11 w-full rounded-md bg-primary px-4 font-medium text-on-primary hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus aria-busy:cursor-progress"
      >
        {isPending ? 'Booking…' : 'Book'}
      </button>
    </form>
  )
}
