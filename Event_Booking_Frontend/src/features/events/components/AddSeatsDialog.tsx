import { useRef, useState, type FormEvent } from 'react'
import { FormAlert } from '../../../components/ui/FormAlert'
import { Modal } from '../../../components/ui/Modal'
import { TextField } from '../../../components/ui/TextField'
import { useSingleFlight } from '../../../hooks/useSingleFlight'
import { getErrorMessage } from '../../../lib/apiClient'
import { seatsLabel } from '../../../lib/format'
import { addSeats } from '../eventsApi'
import type { EventItem } from '../types'

function seatsError(text: string): string | undefined {
  if (text.trim() === '') return 'Enter how many seats to add'
  const seats = Number(text)
  if (!Number.isInteger(seats) || seats < 1) return 'Enter a whole number of seats, at least 1'
  return undefined
}

interface AddSeatsDialogProps {
  event: EventItem
  token: string
  onAdded: (event: EventItem) => void
  onClose: () => void
}

/** Admin dialog to add seats, previewing the new total (reference: Dialogs · Add seats). One request at a time. */
export function AddSeatsDialog({ event, token, onAdded, onClose }: AddSeatsDialogProps) {
  const [value, setValue] = useState('')
  const [fieldError, setFieldError] = useState<string | undefined>()
  const [formError, setFormError] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const { run: submit, isPending } = useSingleFlight(async (seats: number) => {
    setFormError(null)
    try {
      onAdded(await addSeats(token, event.id, seats))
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

  const toAdd = Number(value)
  const preview = seatsError(value) === undefined ? `New total: ${seatsLabel(event.seatsAvailable + toAdd)}` : undefined

  return (
    <Modal title="Add seats" description={`${event.name} · ${seatsLabel(event.seatsAvailable)} left`} onClose={onClose} size="sm">
      <form noValidate onSubmit={handleSubmit} aria-busy={isPending} className="flex flex-col gap-4">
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
          hint={preview ?? 'Seats are added to the ones still available.'}
          data-autofocus
          onChange={(changeEvent) => {
            setValue(changeEvent.target.value)
            setFieldError(undefined)
          }}
        />
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" aria-busy={isPending}>
            {isPending ? 'Adding seats…' : 'Add seats'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
