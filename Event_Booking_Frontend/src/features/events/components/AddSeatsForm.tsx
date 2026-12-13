import { useRef, useState, type FormEvent } from 'react'
import { FormAlert } from '../../../components/ui/FormAlert'
import { TextField } from '../../../components/ui/TextField'
import { useSingleFlight } from '../../../hooks/useSingleFlight'
import { getErrorMessage } from '../../../lib/apiClient'
import { addSeats } from '../eventsApi'
import type { EventItem } from '../types'

interface AddSeatsFormProps {
  event: EventItem
  token: string
  onAdded: (event: EventItem) => void
}

function seatsError(text: string): string | undefined {
  if (text.trim() === '') return 'Enter how many seats to add'
  const seats = Number(text)
  if (!Number.isInteger(seats) || seats < 1) return 'Enter a whole number of seats, at least 1'
  return undefined
}

/** Admin-only form to add seats to an event. One request at a time. */
export function AddSeatsForm({ event, token, onAdded }: AddSeatsFormProps) {
  const [value, setValue] = useState('')
  const [fieldError, setFieldError] = useState<string | undefined>()
  const [formError, setFormError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const { run: submit, isPending } = useSingleFlight(async (seats: number) => {
    setFormError(null)
    try {
      onAdded(await addSeats(token, event.id, seats))
      setValue('')
    } catch (error) {
      setFormError(getErrorMessage(error))
    }
  })

  function handleSubmit(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault()
    const error = seatsError(value)
    if (error) {
      setFieldError(error)
      inputRef.current?.focus()
      return
    }
    void submit(Number(value))
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="w-full space-y-2 sm:w-44">
      <FormAlert message={formError} />
      <TextField
        ref={inputRef}
        label="Seats to add"
        type="number"
        inputMode="numeric"
        min={1}
        step={1}
        value={value}
        error={fieldError}
        onChange={(changeEvent) => {
          setValue(changeEvent.target.value)
          setFieldError(undefined)
        }}
      />
      <button
        type="submit"
        aria-busy={isPending}
        className="h-10 w-full rounded-md border border-field-border bg-surface px-4 text-sm font-medium text-ink hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus aria-busy:cursor-progress"
      >
        {isPending ? 'Adding seats…' : 'Add seats'}
      </button>
    </form>
  )
}
