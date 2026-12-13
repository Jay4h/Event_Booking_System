import { HttpError } from "../errors/HttpError.js";
import type { EventInput } from "../types/event.js";

const TEXT_FIELDS = ["code", "name", "venue", "category"] as const;

function asObject(body: unknown): Record<string, unknown> {
  return typeof body === "object" && body !== null ? (body as Record<string, unknown>) : {};
}

function requiredText(body: Record<string, unknown>, field: (typeof TEXT_FIELDS)[number]): string {
  const value = body[field];
  if (typeof value !== "string" || value.trim() === "") {
    throw HttpError.badRequest(`${field} is required`);
  }
  return value.trim();
}

/** Rejects a missing, unparseable or past start date. Events must start after `now`. */
function requiredFutureDate(value: unknown, now: Date): Date {
  if (typeof value !== "string" || value.trim() === "") {
    throw HttpError.badRequest("startsAt is required and must be a date-time string");
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw HttpError.badRequest("startsAt must be a valid date-time, e.g. 2030-06-15T19:30:00Z");
  }
  if (date.getTime() <= now.getTime()) {
    throw HttpError.badRequest("startsAt can't be in the past. Choose a future date and time");
  }
  return date;
}

function requiredPrice(value: unknown): number {
  // Only real JSON numbers: text such as "499" is rejected, not converted.
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    throw HttpError.badRequest("price must be a number of 0 or more");
  }
  return value;
}

function requiredSeats(value: unknown): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 0) {
    throw HttpError.badRequest("seatsAvailable must be a whole number of 0 or more");
  }
  return value;
}

const MAX_IMAGE_LENGTH = 4 * 1024 * 1024;
const DATA_IMAGE_RE = /^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);base64,[A-Za-z0-9+/=]+$/i;

function optionalImage(value: unknown): string | null {
  if (value === undefined || value === null) return null;
  if (typeof value !== "string") {
    throw HttpError.badRequest("image must be a valid image URL or uploaded image");
  }
  const trimmed = value.trim();
  if (trimmed === "") return null;
  if (trimmed.length > MAX_IMAGE_LENGTH) {
    throw HttpError.badRequest("image is too large (max 3 MB)");
  }
  if (DATA_IMAGE_RE.test(trimmed)) return trimmed;
  try {
    const url = new URL(trimmed);
    if (url.protocol === "http:" || url.protocol === "https:") {
      return trimmed;
    }
  } catch {
    // Fall through to error.
  }
  throw HttpError.badRequest("image must be a valid http(s) URL or uploaded image");
}

/**
 * Validates and normalizes an event sent by an admin. Only known fields are read,
 * so anything else in the body is ignored.
 * The start date must be in the future, on both create and update.
 * @throws HttpError 400 naming the first invalid field.
 */
export function parseEventInput(body: unknown, now: Date = new Date()): EventInput {
  const input = asObject(body);

  return {
    // Codes are case-insensitive: stored in uppercase so "rock-01" and "ROCK-01" collide.
    code: requiredText(input, "code").toUpperCase(),
    name: requiredText(input, "name"),
    venue: requiredText(input, "venue"),
    category: requiredText(input, "category"),
    startsAt: requiredFutureDate(input.startsAt, now),
    price: requiredPrice(input.price),
    seatsAvailable: requiredSeats(input.seatsAvailable),
    image: optionalImage(input.image),
  };
}
