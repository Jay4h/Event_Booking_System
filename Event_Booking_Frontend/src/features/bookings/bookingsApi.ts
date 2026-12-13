import { ApiError, apiRequest } from '../../lib/apiClient'
import type { BookingItem, BookingResult } from './types'

const UNEXPECTED_RESPONSE = 'Unexpected response from the server. Try again.'

function isBookingItem(value: unknown): value is BookingItem {
  if (typeof value !== 'object' || value === null) return false
  const booking = value as Record<string, unknown>
  const event = booking.event as Record<string, unknown> | null | undefined
  const id = typeof booking.id === 'string' ? booking.id : typeof booking._id === 'string' ? booking._id : null
  const eventId = event && (typeof event.id === 'string' ? event.id : typeof event._id === 'string' ? event._id : null)
  return (
    id !== null &&
    (booking.tickets === undefined || booking.tickets === null || (typeof booking.tickets === 'number' && Number.isFinite(booking.tickets))) &&
    typeof booking.totalPrice === 'number' &&
    Number.isFinite(booking.totalPrice) &&
    (booking.status === 'confirmed' || booking.status === 'cancelled') &&
    typeof booking.bookedAt === 'string' &&
    typeof event === 'object' &&
    event !== null &&
    eventId !== null &&
    typeof event.name === 'string' &&
    typeof event.venue === 'string' &&
    typeof event.startsAt === 'string' &&
    (event.image === undefined || event.image === null || typeof event.image === 'string')
  )
}

function resolveTickets(booking: { tickets?: number | null; unitPrice?: number; totalPrice: number }): number | null {
  if (typeof booking.tickets === 'number' && Number.isFinite(booking.tickets) && booking.tickets >= 1) {
    return booking.tickets
  }
  if (
    typeof booking.unitPrice === 'number' &&
    Number.isFinite(booking.unitPrice) &&
    booking.unitPrice > 0 &&
    Number.isFinite(booking.totalPrice) &&
    booking.totalPrice >= 0
  ) {
    return Math.max(1, Math.round(booking.totalPrice / booking.unitPrice))
  }
  return null
}

function normalizeBooking(booking: BookingItem): BookingItem {
  const raw = booking as BookingItem & { _id?: string; event: BookingItem['event'] & { _id?: string } }
  return {
    ...booking,
    id: booking.id ?? raw._id ?? '',
    tickets: resolveTickets(booking),
    event: {
      ...booking.event,
      id: booking.event.id ?? raw.event._id ?? '',
    },
  }
}

function readResult(data: unknown): BookingResult {
  const result = data as Partial<BookingResult> | null
  const seats = result?.seatsAvailable
  if (!isBookingItem(result?.booking) || !(typeof seats === 'number' || seats === null)) {
    throw new ApiError(502, UNEXPECTED_RESPONSE)
  }
  return { booking: normalizeBooking(result.booking), seatsAvailable: seats }
}

/** POST /api/events/:id/book. The server enforces seats, ticket count and no past events. */
export async function bookTickets(token: string, eventId: string, tickets: number): Promise<BookingResult> {
  return readResult(await apiRequest('POST', `/api/events/${encodeURIComponent(eventId)}/book`, { token, body: { tickets } }))
}

/** GET /api/bookings/me: the signed-in user's bookings, newest first. */
export async function fetchMyBookings(token: string): Promise<BookingItem[]> {
  const data = await apiRequest('GET', '/api/bookings/me', { token })
  const bookings = Array.isArray(data) ? data : (data as { bookings?: unknown } | null)?.bookings
  if (!Array.isArray(bookings) || !bookings.every(isBookingItem)) throw new ApiError(502, UNEXPECTED_RESPONSE)
  return bookings.map(normalizeBooking)
}

/** POST /api/bookings/:id/cancel. Only the owner, only before the event starts. */
export async function cancelBooking(token: string, bookingId: string): Promise<BookingResult> {
  return readResult(await apiRequest('POST', `/api/bookings/${encodeURIComponent(bookingId)}/cancel`, { token }))
}
