import type { BookingStatus } from "../models/Booking.js";

/** A booking as returned by the API. Dates are ISO strings. */
export interface PublicBooking {
  id: string;
  userId: string;
  tickets: number;
  unitPrice: number;
  totalPrice: number;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt: string | null;
  event: {
    id: string;
    code: string;
    name: string;
    venue: string;
    category: string;
    startsAt: string;
    image: string | null;
  };
}

/** Result of booking or cancelling: the booking plus the event's seats left (null if the event was deleted). */
export interface BookingResult {
  booking: PublicBooking;
  seatsAvailable: number | null;
}
