import { useId, useRef, useState, type ChangeEvent, type FormEvent, type RefObject } from 'react'
import { DateTimeField } from '../../../components/ui/DateTimeField'
import { FormAlert } from '../../../components/ui/FormAlert'
import { Icon } from '../../../components/ui/Icon'
import { TextField } from '../../../components/ui/TextField'
import { useSingleFlight } from '../../../hooks/useSingleFlight'
import { getErrorMessage } from '../../../lib/apiClient'
import { hasErrors, type FieldErrors } from '../../../lib/formErrors'
import { EMPTY_EVENT_FORM, earliestStartInput, toEventInput, validateEventForm } from '../eventForm'
import type { EventFormValues, EventInput } from '../types'

type Field = keyof EventFormValues

const FIELD_ORDER: readonly Field[] = ['code', 'category', 'name', 'venue', 'startsAt', 'price', 'seatsAvailable', 'image']
const MAX_IMAGE_BYTES = 2.5 * 1024 * 1024

/** Suggestions only: category stays free text, as the API allows. */
const CATEGORY_SUGGESTIONS = ['Concert', 'Conference', 'Sports', 'Theatre']

interface EventFormProps {
  initialValues?: EventFormValues
  submitLabel: string
  pendingLabel: string
  /** Sends the event. Throw an ApiError to show its message and keep the form filled. */
  onSubmit: (input: EventInput) => Promise<void>
  onCancel: () => void
}

/**
 * Create or edit form for an event, laid out as in the reference's event dialog.
 * One request at a time; invalid input (including a start in the past) never leaves the browser.
 */
export function EventForm({ initialValues = EMPTY_EVENT_FORM, submitLabel, pendingLabel, onSubmit, onCancel }: EventFormProps) {
  const [values, setValues] = useState<EventFormValues>(initialValues)
  const [errors, setErrors] = useState<FieldErrors<EventFormValues>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const suggestionsId = useId()
  const imageInputId = useId()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const inputRefs: Record<Field, RefObject<HTMLInputElement | null>> = {
    code: useRef<HTMLInputElement>(null),
    name: useRef<HTMLInputElement>(null),
    venue: useRef<HTMLInputElement>(null),
    category: useRef<HTMLInputElement>(null),
    startsAt: useRef<HTMLInputElement>(null),
    price: useRef<HTMLInputElement>(null),
    seatsAvailable: useRef<HTMLInputElement>(null),
    image: useRef<HTMLInputElement>(null),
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

  function handleImageFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setErrors((current) => ({ ...current, image: 'Please choose an image file (PNG, JPG, WebP, GIF)' }))
      return
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setErrors((current) => ({ ...current, image: 'Image must be smaller than 2.5 MB' }))
      return
    }
    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        updateField('image', reader.result)
      }
    }
    reader.readAsDataURL(file)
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
    <form noValidate onSubmit={handleSubmit} aria-busy={isPending} className="flex flex-col gap-5">
      <FormAlert message={formError} />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Event code" type="text" autoComplete="off" data-autofocus {...field('code')} />
        <TextField label="Category" type="text" autoComplete="off" list={suggestionsId} {...field('category')} />
        <datalist id={suggestionsId}>
          {CATEGORY_SUGGESTIONS.map((category) => (
            <option key={category} value={category} />
          ))}
        </datalist>
        <div className="sm:col-span-2">
          <TextField label="Event name" type="text" autoComplete="off" {...field('name')} />
        </div>
        <div className="sm:col-span-2">
          <TextField label="Venue" type="text" autoComplete="off" {...field('venue')} />
        </div>
        <DateTimeField
          label="Date and start time"
          value={values.startsAt}
          minDate={new Date(earliestStartInput())}
          error={errors.startsAt}
          inputRef={inputRefs.startsAt}
          onChange={(next) => updateField('startsAt', next)}
        />
        <TextField
          label="Ticket price (₹)"
          type="number"
          inputMode="decimal"
          min={0}
          step="0.01"
          hint="Use 0 for a free event."
          {...field('price')}
        />
        <TextField label="Seats available" type="number" inputMode="numeric" min={0} step={1} {...field('seatsAvailable')} />

        <div className="flex flex-col gap-2 sm:col-span-2">
          <label htmlFor={imageInputId} className="field-label">
            Event image (optional)
          </label>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            {values.image ? (
              <div className="relative h-24 w-40 shrink-0 overflow-hidden rounded-lg border border-line bg-surface">
                <img src={values.image} alt="Event preview" className="h-full w-full object-contain" />
              </div>
            ) : (
              <div className="flex h-24 w-40 shrink-0 items-center justify-center rounded-lg border border-dashed border-field-strong bg-surface text-ink-muted">
                <Icon name="image" size={24} strokeWidth={1.5} />
              </div>
            )}
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  aria-label="Upload event image"
                  onChange={handleImageFile}
                  className="sr-only"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="btn btn-secondary btn-sm gap-1.5"
                >
                  <Icon name="upload" size={15} />
                  {values.image ? 'Replace image' : 'Upload image'}
                </button>
                {values.image && (
                  <button
                    type="button"
                    onClick={() => updateField('image', '')}
                    className="btn btn-danger-outline btn-sm"
                  >
                    Remove
                  </button>
                )}
              </div>
              <input
                ref={inputRefs.image}
                id={imageInputId}
                name="image"
                type="url"
                placeholder="Or paste an image URL (https://...)"
                value={values.image.startsWith('data:') ? '' : values.image}
                aria-invalid={errors.image ? 'true' : undefined}
                onChange={(event) => updateField('image', event.target.value)}
                className="input bg-surface"
              />
              {errors.image ? (
                <p className="field-error">{errors.image}</p>
              ) : (
                <p className="field-hint">PNG, JPG, WebP or GIF up to 2.5 MB, or an image URL.</p>
              )}
            </div>
          </div>
        </div>
      </div>
      <div className="flex flex-col-reverse gap-3 border-t border-divider pt-4 sm:flex-row sm:justify-end">
        <button type="button" className="btn btn-secondary" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary" aria-busy={isPending}>
          {isPending ? pendingLabel : submitLabel}
        </button>
      </div>
    </form>
  )
}
