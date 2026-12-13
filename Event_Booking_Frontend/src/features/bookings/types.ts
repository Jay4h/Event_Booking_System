export type BookingStatus = 'confirmed' | 'cancelled'

/** A booking as returned by the API. Dates are ISO strings. */
export interface BookingItem {
  id: string
  userId: string
  /** Number of tickets, or null if omitted on a legacy free-event record. */
  tickets: number | null
  /** Ticket price at the time of booking. */
  unitPrice: number
  totalPrice: number
  status: BookingStatus
  bookedAt: string
  cancelledAt: string | null
  /** Event details as they were when the booking was made. */
  event: {
    id: string
    code: string
    name: string
    venue: string
    category: string
    startsAt: string
    image?: string | null
  }
}

export interface BookingResult {
  booking: BookingItem
  /** Seats left on the event afterwards, or null if the event no longer exists. */
  seatsAvailable: number | null
}
