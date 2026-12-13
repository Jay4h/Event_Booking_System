import { HttpError } from "../errors/HttpError.js";

function asObject(body: unknown): Record<string, unknown> {
  return typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {};
}

/** A whole number of at least 1, sent as a real JSON number (text such as "2" is rejected). */
function isPositiveWholeNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1;
}

/**
 * Reads `{ "tickets": n }` for POST /api/events/:id/book. Only `tickets` is read:
 * the user always comes from the verified token, never from the body.
 * @throws HttpError 400 unless tickets is a whole number of at least 1.
 */
export function parseTickets(body: unknown): number {
  const { tickets } = asObject(body);
  if (!isPositiveWholeNumber(tickets)) {
    throw HttpError.badRequest("tickets must be a whole number of at least 1");
  }
  return tickets;
}

/**
 * Reads `{ "seats": n }` for POST /api/events/:id/add-seats.
 * @throws HttpError 400 unless seats is a whole number of at least 1.
 */
export function parseSeatsToAdd(body: unknown): number {
  const { seats } = asObject(body);
  if (!isPositiveWholeNumber(seats)) {
    throw HttpError.badRequest("seats must be a whole number of at least 1");
  }
  return seats;
}
