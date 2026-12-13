import { ApiError, apiRequest } from '../../lib/apiClient'
import type { BookingItem, BookingResult } from './types'

const UNEXPECTED_RESPONSE = 'Unexpected response from the server. Try again.'

function isBookingItem(value: unknown): value is BookingItem {
  if (typeof value !== 'object' || value === null) return false
  const booking = value as Record<string, unknown>
  const event = booking.event as Record<string, unknown> | null | undefined
  return (
    typeof booking.id === 'string' &&
    typeof booking.tickets === 'number' &&
    typeof booking.totalPrice === 'number' &&
    (booking.status === 'confirmed' || booking.status === 'cancelled') &&
    typeof booking.bookedAt === 'string' &&
    typeof event === 'object' &&
    event !== null &&
    typeof event.id === 'string' &&
    typeof event.name === 'string' &&
    typeof event.venue === 'string' &&
    typeof event.startsAt === 'string'
  )
}

function readResult(data: unknown): BookingResult {
  const result = data as Partial<BookingResult> | null
  const seats = result?.seatsAvailable
  if (!isBookingItem(result?.booking) || !(typeof seats === 'number' || seats === null)) {
    throw new ApiError(502, UNEXPECTED_RESPONSE)
  }
  return { booking: result.booking, seatsAvailable: seats }
}

/** POST /api/events/:id/book. The server enforces seats, ticket count and no past events. */
export async function bookTickets(token: string, eventId: string, tickets: number): Promise<BookingResult> {
  return readResult(await apiRequest('POST', `/api/events/${encodeURIComponent(eventId)}/book`, { token, body: { tickets } }))
}

/** GET /api/bookings/me: the signed-in user's bookings, newest first. */
export async function fetchMyBookings(token: string): Promise<BookingItem[]> {
  const data = await apiRequest('GET', '/api/bookings/me', { token })
  const bookings = (data as { bookings?: unknown } | null)?.bookings
  if (!Array.isArray(bookings) || !bookings.every(isBookingItem)) throw new ApiError(502, UNEXPECTED_RESPONSE)
  return bookings
}

/** POST /api/bookings/:id/cancel. Only the owner, only before the event starts. */
export async function cancelBooking(token: string, bookingId: string): Promise<BookingResult> {
  return readResult(await apiRequest('POST', `/api/bookings/${encodeURIComponent(bookingId)}/cancel`, { token }))
}
