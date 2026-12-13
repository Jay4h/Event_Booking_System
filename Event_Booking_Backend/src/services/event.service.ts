import { isValidObjectId, type QueryFilter } from "mongoose";
import { HttpError } from "../errors/HttpError.js";
import { Event, type EventAttributes, type EventDocument } from "../models/Event.js";
import type { EventInput, PublicEvent } from "../types/event.js";
import { isDuplicateKeyError } from "../utils/mongoErrors.js";
import type { EventSearchFilters } from "../validators/eventSearch.validator.js";

const EVENT_NOT_FOUND = "Event not found";

function duplicateCodeError(code: string): HttpError {
  return HttpError.conflict(`An event with code ${code} already exists`);
}

/** Escapes regex metacharacters so user text is matched literally. */
function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Maps a stored event to the shape returned by the API. */
export function toPublicEvent(event: EventDocument): PublicEvent {
  return {
    id: event.id,
    code: event.code,
    name: event.name,
    venue: event.venue,
    category: event.category,
    startsAt: event.startsAt.toISOString(),
    price: event.price,
    seatsAvailable: event.seatsAvailable,
  };
}

/**
 * Creates an event.
 * @throws HttpError 409 when another event already uses the same code.
 */
export async function createEvent(input: EventInput): Promise<PublicEvent> {
  if (await Event.exists({ code: input.code })) {
    throw duplicateCodeError(input.code);
  }

  try {
    const event = await Event.create(input);
    return toPublicEvent(event);
  } catch (err) {
    // The unique index catches a concurrent create that passed the check above.
    if (isDuplicateKeyError(err)) {
      throw duplicateCodeError(input.code);
    }
    throw err;
  }
}

/**
 * Upcoming events matching the filters, soonest first.
 * Events whose start time has passed are never returned, since they cannot be booked.
 */
export async function searchEvents(filters: EventSearchFilters = {}): Promise<PublicEvent[]> {
  const startsAt: Record<string, Date> = { $gt: new Date() };
  if (filters.from) startsAt.$gte = filters.from;
  if (filters.to) startsAt.$lte = filters.to;

  const query: QueryFilter<EventAttributes> = { startsAt };
  if (filters.name) query.name = { $regex: escapeRegex(filters.name), $options: "i" };
  if (filters.venue) query.venue = { $regex: escapeRegex(filters.venue), $options: "i" };
  if (filters.category) query.category = { $regex: `^${escapeRegex(filters.category)}$`, $options: "i" };

  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
    const price: Record<string, number> = {};
    if (filters.minPrice !== undefined) price.$gte = filters.minPrice;
    if (filters.maxPrice !== undefined) price.$lte = filters.maxPrice;
    query.price = price;
  }

  const events = await Event.find(query).sort({ startsAt: 1 });
  return events.map(toPublicEvent);
}

/** Every upcoming event, soonest first. */
export function listUpcomingEvents(): Promise<PublicEvent[]> {
  return searchEvents();
}

/**
 * Replaces an event's details.
 * @throws HttpError 404 when the event does not exist; 409 when the code belongs to another event.
 */
export async function updateEvent(id: string, input: EventInput): Promise<PublicEvent> {
  if (!isValidObjectId(id) || !(await Event.exists({ _id: id }))) {
    throw HttpError.notFound(EVENT_NOT_FOUND);
  }
  if (await Event.exists({ code: input.code, _id: { $ne: id } })) {
    throw duplicateCodeError(input.code);
  }

  try {
    const event = await Event.findByIdAndUpdate(id, input, { new: true, runValidators: true });
    if (!event) throw HttpError.notFound(EVENT_NOT_FOUND);
    return toPublicEvent(event);
  } catch (err) {
    if (isDuplicateKeyError(err)) {
      throw duplicateCodeError(input.code);
    }
    throw err;
  }
}

/** @throws HttpError 404 when the event does not exist. */
export async function deleteEvent(id: string): Promise<void> {
  const deleted = isValidObjectId(id) ? await Event.findByIdAndDelete(id) : null;
  if (!deleted) {
    throw HttpError.notFound(EVENT_NOT_FOUND);
  }
}

/**
 * Adds seats to an event with an atomic increment, so it combines safely with
 * simultaneous bookings and other seat additions.
 * @throws HttpError 404 when the event does not exist.
 */
export async function addSeats(id: string, seats: number): Promise<PublicEvent> {
  const event = isValidObjectId(id)
    ? await Event.findByIdAndUpdate(id, { $inc: { seatsAvailable: seats } }, { new: true })
    : null;
  if (!event) {
    throw HttpError.notFound(EVENT_NOT_FOUND);
  }
  return toPublicEvent(event);
}
