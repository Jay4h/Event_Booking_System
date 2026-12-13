import { isValidObjectId } from "mongoose";
import { HttpError } from "../errors/HttpError.js";
import { Booking, type BookingDocument } from "../models/Booking.js";
import { Event } from "../models/Event.js";
import type { BookingResult, PublicBooking } from "../types/booking.js";

export const BOOKING_ERRORS = {
  eventNotFound: "Event not found",
  bookingNotFound: "Booking not found",
  eventInPast: "This event has already started or is in the past, so it can't be booked",
  notOwner: "You can only cancel your own bookings",
  alreadyCancelled: "This booking is already cancelled",
  eventStarted: "This event has already started, so the booking can no longer be cancelled",
} as const;

function notEnoughSeats(seatsAvailable: number): HttpError {
  return seatsAvailable === 0
    ? HttpError.conflict("This event is sold out")
    : HttpError.conflict(`Only ${seatsAvailable} seats left. Choose ${seatsAvailable} or fewer tickets`);
}

/** Money is kept to two decimal places. */
function roundMoney(amount: number): number {
  return Math.round(amount * 100) / 100;
}

/** Recovers ticket count for legacy records that may lack a stored `tickets` field. */
export function resolveTicketCount(booking: Pick<BookingDocument, "tickets" | "unitPrice" | "totalPrice">): number {
  if (typeof booking.tickets === "number" && Number.isFinite(booking.tickets) && booking.tickets >= 1) {
    return booking.tickets;
  }
  if (
    typeof booking.unitPrice === "number" &&
    Number.isFinite(booking.unitPrice) &&
    booking.unitPrice > 0 &&
    typeof booking.totalPrice === "number" &&
    Number.isFinite(booking.totalPrice) &&
    booking.totalPrice >= 0
  ) {
    return Math.max(1, Math.round(booking.totalPrice / booking.unitPrice));
  }
  return 1;
}

export function toPublicBooking(booking: BookingDocument): PublicBooking {
  return {
    id: booking.id,
    userId: booking.userId.toString(),
    tickets: resolveTicketCount(booking),
    unitPrice: booking.unitPrice,
    totalPrice: booking.totalPrice,
    status: booking.status,
    bookedAt: booking.bookedAt.toISOString(),
    cancelledAt: booking.cancelledAt ? booking.cancelledAt.toISOString() : null,
    event: {
      id: booking.eventId.toString(),
      code: booking.event.code,
      name: booking.event.name,
      venue: booking.event.venue,
      category: booking.event.category,
      startsAt: booking.event.startsAt.toISOString(),
      image: booking.event.image ?? null,
    },
  };
}

/**
 * Books tickets for an upcoming event.
 *
 * Seats are taken with a single atomic update that only matches while the event is
 * still in the future and has enough seats, so simultaneous bookings can never
 * oversell or push seats below zero. If saving the booking then fails, the seats
 * are given back.
 *
 * @throws HttpError 404 when the event does not exist; 400 when it has started or is past;
 *   409 when there are not enough seats left. Seats are unchanged in every failure case.
 */
export async function bookTickets(
  userId: string,
  eventId: string,
  tickets: number,
  now: Date = new Date(),
): Promise<BookingResult> {
  if (!isValidObjectId(eventId)) throw HttpError.notFound(BOOKING_ERRORS.eventNotFound);

  const event = await Event.findOneAndUpdate(
    { _id: eventId, startsAt: { $gt: now }, seatsAvailable: { $gte: tickets } },
    { $inc: { seatsAvailable: -tickets } },
    { new: true },
  );

  if (!event) {
    // Work out which rule failed, to give a clear error. Nothing was changed.
    const existing = await Event.findById(eventId);
    if (!existing) throw HttpError.notFound(BOOKING_ERRORS.eventNotFound);
    if (existing.startsAt.getTime() <= now.getTime()) throw HttpError.badRequest(BOOKING_ERRORS.eventInPast);
    throw notEnoughSeats(existing.seatsAvailable);
  }

  try {
    const booking = await Booking.create({
      userId,
      eventId,
      tickets,
      unitPrice: event.price,
      totalPrice: roundMoney(event.price * tickets),
      status: "confirmed",
      bookedAt: now,
      event: {
        code: event.code,
        name: event.name,
        venue: event.venue,
        category: event.category,
        startsAt: event.startsAt,
        image: event.image ?? null,
      },
    });
    return { booking: toPublicBooking(booking), seatsAvailable: event.seatsAvailable };
  } catch (err) {
    // Give the seats back so a failed save never loses them.
    await Event.updateOne({ _id: eventId }, { $inc: { seatsAvailable: tickets } });
    throw err;
  }
}

/**
 * Cancels a booking: marks it cancelled and returns its tickets to the event's seats.
 *
 * The status change is a single atomic update that only matches a confirmed booking,
 * so simultaneous cancel requests return the tickets exactly once.
 *
 * @throws HttpError 404 when the booking does not exist; 403 when it belongs to someone else;
 *   409 when it is already cancelled; 400 when the event has already started.
 */
export async function cancelBooking(userId: string, bookingId: string, now: Date = new Date()): Promise<BookingResult> {
  const booking = isValidObjectId(bookingId) ? await Booking.findById(bookingId) : null;
  if (!booking) throw HttpError.notFound(BOOKING_ERRORS.bookingNotFound);
  if (booking.userId.toString() !== userId) throw HttpError.forbidden(BOOKING_ERRORS.notOwner);
  if (booking.status === "cancelled") throw HttpError.conflict(BOOKING_ERRORS.alreadyCancelled);

  // Use the live event's start time if it still exists (it may have been rescheduled).
  const event = await Event.findById(booking.eventId);
  const startsAt = event?.startsAt ?? booking.event.startsAt;
  if (startsAt.getTime() <= now.getTime()) throw HttpError.badRequest(BOOKING_ERRORS.eventStarted);

  const cancelled = await Booking.findOneAndUpdate(
    { _id: booking._id, status: "confirmed" },
    { $set: { status: "cancelled", cancelledAt: now } },
    { new: true },
  );
  if (!cancelled) throw HttpError.conflict(BOOKING_ERRORS.alreadyCancelled); // another request won the race

  const updatedEvent = await Event.findByIdAndUpdate(
    booking.eventId,
    { $inc: { seatsAvailable: resolveTicketCount(booking) } },
    { new: true },
  );
  return { booking: toPublicBooking(cancelled), seatsAvailable: updatedEvent?.seatsAvailable ?? null };
}

/** The user's own bookings (confirmed and cancelled), newest first, with live event images. */
export async function listBookingsForUser(userId: string): Promise<PublicBooking[]> {
  const bookings = await Booking.find({ userId }).sort({ bookedAt: -1, _id: -1 });
  if (bookings.length === 0) return [];

  const eventIds = [...new Set(bookings.map((booking) => booking.eventId.toString()))];
  const liveEvents = await Event.find({ _id: { $in: eventIds } }).select("image");
  const imageByEventId = new Map(liveEvents.map((event) => [event.id, event.image ?? null]));

  return bookings.map((booking) => {
    const publicBooking = toPublicBooking(booking);
    const liveImage = imageByEventId.get(booking.eventId.toString());
    if (liveImage !== undefined) {
      publicBooking.event.image = liveImage;
    }
    return publicBooking;
  });
}
