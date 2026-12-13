import { isValidObjectId, type QueryFilter } from "mongoose";
import { HttpError } from "../errors/HttpError.js";
import { Booking } from "../models/Booking.js";
import { Event, type EventAttributes, type EventDocument } from "../models/Event.js";
import type {
  EventInput,
  EventSearchResult,
  EventSort,
  PaginatedEventSearchResult,
  PublicEvent,
} from "../types/event.js";
import { isDuplicateKeyError } from "../utils/mongoErrors.js";
import type { EventSearchFilters, EventSearchRequest } from "../validators/eventSearch.validator.js";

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
    image: event.image ?? null,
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

function containsText(text: string) {
  return { $regex: escapeRegex(text), $options: "i" };
}

function buildSearchQuery(filters: EventSearchFilters): QueryFilter<EventAttributes> {
  // Only events that have not started yet can be booked, so search never returns past events.
  const startsAt: Record<string, Date> = { $gt: new Date() };
  if (filters.from) startsAt.$gte = filters.from;
  if (filters.to) startsAt.$lte = filters.to;

  const query: QueryFilter<EventAttributes> = { startsAt };
  if (filters.q) query.$or = [{ name: containsText(filters.q) }, { venue: containsText(filters.q) }];
  if (filters.name) query.name = containsText(filters.name);
  if (filters.venue) query.venue = containsText(filters.venue);
  if (filters.category) query.category = { $regex: `^${escapeRegex(filters.category)}$`, $options: "i" };

  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
    const price: Record<string, number> = {};
    if (filters.minPrice !== undefined) price.$gte = filters.minPrice;
    if (filters.maxPrice !== undefined) price.$lte = filters.maxPrice;
    query.price = price;
  }
  return query;
}

/** Every ordering ends with startsAt then _id, so pages never overlap or skip events. */
const SORT_ORDERS: Record<EventSort, Record<string, 1 | -1>> = {
  date: { startsAt: 1, _id: 1 },
  "price-asc": { price: 1, startsAt: 1, _id: 1 },
  "price-desc": { price: -1, startsAt: 1, _id: 1 },
};

/**
 * Distinct categories of all upcoming events, alphabetical.
 * Spellings differing only in case are merged, keeping the first in code-point order.
 */
export async function listUpcomingCategories(): Promise<string[]> {
  const categories: string[] = await Event.distinct("category", buildSearchQuery({}));
  const sorted = categories.sort((a, b) => {
    const byName = a.localeCompare(b, "en", { sensitivity: "base" });
    if (byName !== 0) return byName;
    return a < b ? -1 : a > b ? 1 : 0;
  });

  const seen = new Set<string>();
  return sorted.filter((category) => {
    const key = category.toLocaleLowerCase("en");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * Upcoming events matching the filters, in the given order.
 * Events whose start time has passed are never returned, since they cannot be booked.
 */
export async function searchEvents(filters: EventSearchFilters = {}, sort: EventSort = "date"): Promise<PublicEvent[]> {
  const events = await Event.find(buildSearchQuery(filters)).sort(SORT_ORDERS[sort]);
  return events.map(toPublicEvent);
}

/**
 * Search with totals and the category list. With pagination only the requested page is
 * loaded (count + skip/limit in MongoDB); without it every match is returned.
 */
export async function searchEventCatalogue(request: EventSearchRequest): Promise<EventSearchResult | PaginatedEventSearchResult> {
  const { filters, sort, pagination } = request;

  if (!pagination) {
    const [events, categories] = await Promise.all([searchEvents(filters, sort), listUpcomingCategories()]);
    return { events, total: events.length, categories };
  }

  const { page, limit } = pagination;
  const query = buildSearchQuery(filters);
  const [total, events, categories] = await Promise.all([
    Event.countDocuments(query),
    Event.find(query)
      .sort(SORT_ORDERS[sort])
      .skip((page - 1) * limit)
      .limit(limit),
    listUpcomingCategories(),
  ]);

  return {
    events: events.map(toPublicEvent),
    total,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(total / limit)),
    categories,
  };
}

/** Every upcoming event, soonest first. */
export function listUpcomingEvents(): Promise<PublicEvent[]> {
  return searchEvents();
}

/**
 * Any event by id, including past ones (a booking still links to its event).
 * @throws HttpError 404 when the id is malformed or no event has it.
 */
export async function getEventById(id: string): Promise<PublicEvent> {
  const event = isValidObjectId(id) ? await Event.findById(id) : null;
  if (!event) {
    throw HttpError.notFound(EVENT_NOT_FOUND);
  }
  return toPublicEvent(event);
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
    await Booking.updateMany(
      { eventId: event._id },
      {
        $set: {
          "event.code": event.code,
          "event.name": event.name,
          "event.venue": event.venue,
          "event.category": event.category,
          "event.startsAt": event.startsAt,
          "event.image": event.image ?? null,
        },
      },
    );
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
