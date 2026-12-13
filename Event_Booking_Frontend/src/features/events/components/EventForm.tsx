import { useRef, useState, type ChangeEvent, type FormEvent, type RefObject } from 'react'
import { FormAlert } from '../../../components/ui/FormAlert'
import { TextField } from '../../../components/ui/TextField'
import { useSingleFlight } from '../../../hooks/useSingleFlight'
import { getErrorMessage } from '../../../lib/apiClient'
import { hasErrors, type FieldErrors } from '../../../lib/formErrors'
import { EMPTY_EVENT_FORM, earliestStartInput, toEventInput, validateEventForm } from '../eventForm'
import type { EventFormValues, EventInput } from '../types'

type Field = keyof EventFormValues

const FIELD_ORDER: readonly Field[] = ['code', 'name', 'venue', 'category', 'startsAt', 'price', 'seatsAvailable']

interface EventFormProps {
  initialValues?: EventFormValues
  submitLabel: string
  pendingLabel: string
  /** Sends the event. Throw an ApiError to show its message and keep the form filled. */
  onSubmit: (input: EventInput) => Promise<void>
  onCancel?: () => void
}

/** Create or edit form for an event. One request at a time; invalid input never leaves the browser. */
export function EventForm({ initialValues = EMPTY_EVENT_FORM, submitLabel, pendingLabel, onSubmit, onCancel }: EventFormProps) {
  const [values, setValues] = useState<EventFormValues>(initialValues)
  const [errors, setErrors] = useState<FieldErrors<EventFormValues>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const inputRefs: Record<Field, RefObject<HTMLInputElement | null>> = {
    code: useRef<HTMLInputElement>(null),
    name: useRef<HTMLInputElement>(null),
    venue: useRef<HTMLInputElement>(null),
    category: useRef<HTMLInputElement>(null),
    startsAt: useRef<HTMLInputElement>(null),
    price: useRef<HTMLInputElement>(null),
    seatsAvailable: useRef<HTMLInputElement>(null),
  }

  const { run: submitEvent, isPending } = useSingleFlight(async (input: EventInput) => {
    setFormError(null)
    try {
      await onSubmit(input)
    } catch (error) {
      setFormError(getErrorMessage(error))
    }
  })

  function updateField(field: Field, value: string) {
    setValues((current) => ({ ...current, [field]: value }))
    setErrors((current) => (current[field] ? { ...current, [field]: undefined } : current))
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const validationErrors = validateEventForm(values)
    if (hasErrors(validationErrors)) {
      setErrors(validationErrors)
      const firstInvalid = FIELD_ORDER.find((field) => validationErrors[field])
      if (firstInvalid) inputRefs[firstInvalid].current?.focus()
      return
    }

    void submitEvent(toEventInput(values))
  }

  function field(name: Field) {
    return {
      ref: inputRefs[name],
      name,
      value: values[name],
      error: errors[name],
      onChange: (event: ChangeEvent<HTMLInputElement>) => updateField(name, event.target.value),
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="space-y-5">
      <FormAlert message={formError} />
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField label="Code" type="text" autoComplete="off" {...field('code')} />
        <TextField label="Name" type="text" autoComplete="off" {...field('name')} />
        <TextField label="Venue" type="text" autoComplete="off" {...field('venue')} />
        <TextField label="Category" type="text" autoComplete="off" {...field('category')} />
        <TextField label="Starts at" type="datetime-local" min={earliestStartInput()} {...field('startsAt')} />
        <TextField label="Price" type="number" inputMode="decimal" min={0} step="0.01" {...field('price')} />
        <TextField label="Seats available" type="number" inputMode="numeric" min={0} step={1} {...field('seatsAvailable')} />
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <button
          type="submit"
          aria-busy={isPending}
          className="h-11 rounded-md bg-primary px-5 font-medium text-on-primary hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus aria-busy:cursor-progress"
        >
          {isPending ? pendingLabel : submitLabel}
        </button>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="h-11 rounded-md border border-field-border bg-surface px-5 font-medium text-ink hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  )
}
