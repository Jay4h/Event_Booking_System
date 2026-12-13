import type { FieldErrors } from '../../lib/formErrors'
import type { EventFormValues, EventInput, EventItem } from './types'

export const EMPTY_EVENT_FORM: EventFormValues = {
  code: '',
  name: '',
  venue: '',
  category: '',
  startsAt: '',
  price: '',
  seatsAvailable: '',
  image: '',
}

const pad = (value: number) => String(value).padStart(2, '0')

/** ISO date-time to a datetime-local value in the browser's time zone. */
export function toLocalDateTimeInput(iso: string): string {
  const date = new Date(iso)
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}

const MINUTE_MS = 60_000

/**
 * Earliest start the date picker may offer: the next whole minute after `now`,
 * as a datetime-local value. The current minute has already partly passed,
 * and the server rejects any start that is not in the future.
 */
export function earliestStartInput(now: Date = new Date()): string {
  const nextMinute = Math.floor(now.getTime() / MINUTE_MS) * MINUTE_MS + MINUTE_MS
  return toLocalDateTimeInput(new Date(nextMinute).toISOString())
}

/** Pre-fills the form from an existing event. */
export function toEventFormValues(event: EventItem): EventFormValues {
  return {
    code: event.code,
    name: event.name,
    venue: event.venue,
    category: event.category,
    startsAt: toLocalDateTimeInput(event.startsAt),
    price: String(event.price),
    seatsAvailable: String(event.seatsAvailable),
    image: event.image ?? '',
  }
}

const TEXT_FIELDS = [
  ['code', 'Enter an event code'],
  ['name', 'Enter the event name'],
  ['venue', 'Enter the venue'],
  ['category', 'Enter a category'],
] as const

/**
 * Mirrors the backend's 400 rules so invalid events never leave the browser.
 * The start must be after `now`; the picker's `min` stops most past dates, but typed
 * or pasted values and a page left open for a while are caught here.
 */
export function validateEventForm(values: EventFormValues, now: Date = new Date()): FieldErrors<EventFormValues> {
  const errors: FieldErrors<EventFormValues> = {}

  for (const [field, message] of TEXT_FIELDS) {
    if (values[field].trim() === '') errors[field] = message
  }

  const startsAt = new Date(values.startsAt)
  if (values.startsAt === '' || Number.isNaN(startsAt.getTime())) {
    errors.startsAt = 'Choose the date and time the event starts'
  } else if (startsAt.getTime() <= now.getTime()) {
    errors.startsAt = "The start can't be in the past. Choose a future date and time."
  }

  const price = Number(values.price)
  if (values.price.trim() === '' || !Number.isFinite(price) || price < 0) {
    errors.price = 'Enter a price of 0 or more'
  }

  const seats = Number(values.seatsAvailable)
  if (values.seatsAvailable.trim() === '' || !Number.isInteger(seats) || seats < 0) {
    errors.seatsAvailable = 'Enter a whole number of seats, 0 or more'
  }

  const image = values.image.trim()
  if (image !== '' && !/^https?:\/\/\S+$/i.test(image) && !/^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);base64,/i.test(image)) {
    errors.image = 'Upload an image file or enter a valid http(s) image URL'
  }

  return errors
}

/** Converts valid form values to the API payload. Call only after validateEventForm passes. */
export function toEventInput(values: EventFormValues): EventInput {
  const image = values.image.trim()
  return {
    code: values.code.trim(),
    name: values.name.trim(),
    venue: values.venue.trim(),
    category: values.category.trim(),
    startsAt: new Date(values.startsAt).toISOString(),
    price: Number(values.price),
    seatsAvailable: Number(values.seatsAvailable),
    ...(image ? { image } : { image: null }),
  }
}
