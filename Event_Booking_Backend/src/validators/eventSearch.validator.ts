import { HttpError } from "../errors/HttpError.js";

/** Search filters after validation. Every field is optional. */
export interface EventSearchFilters {
  name?: string;
  venue?: string;
  category?: string;
  from?: Date;
  to?: Date;
  minPrice?: number;
  maxPrice?: number;
}

const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** A query value as text, or undefined when absent or blank. Repeated parameters are rejected. */
function optionalText(query: Record<string, unknown>, key: string): string | undefined {
  const value = query[key];
  if (value === undefined) return undefined;
  if (typeof value !== "string") {
    throw HttpError.badRequest(`${key} must be given once, as text`);
  }
  const trimmed = value.trim();
  return trimmed === "" ? undefined : trimmed;
}

/**
 * Parses a date filter. A date-only `to` (YYYY-MM-DD) means the end of that day in UTC,
 * so events later that day are still included.
 */
function optionalDate(query: Record<string, unknown>, key: "from" | "to"): Date | undefined {
  const text = optionalText(query, key);
  if (text === undefined) return undefined;

  const date = new Date(key === "to" && DATE_ONLY_PATTERN.test(text) ? `${text}T23:59:59.999Z` : text);
  if (Number.isNaN(date.getTime())) {
    throw HttpError.badRequest(`${key} must be a valid date, e.g. 2030-06-15 or 2030-06-15T19:30:00Z`);
  }
  return date;
}

function optionalPrice(query: Record<string, unknown>, key: "minPrice" | "maxPrice"): number | undefined {
  const text = optionalText(query, key);
  if (text === undefined) return undefined;

  const price = Number(text);
  if (!Number.isFinite(price) || price < 0) {
    throw HttpError.badRequest(`${key} must be a number of 0 or more`);
  }
  return price;
}

/**
 * Validates search query parameters.
 * @throws HttpError 400 for unparseable dates or prices, or a range whose start is after its end.
 */
export function parseEventSearch(query: unknown): EventSearchFilters {
  const input = typeof query === "object" && query !== null ? (query as Record<string, unknown>) : {};

  const filters: EventSearchFilters = {
    name: optionalText(input, "name"),
    venue: optionalText(input, "venue"),
    category: optionalText(input, "category"),
    from: optionalDate(input, "from"),
    to: optionalDate(input, "to"),
    minPrice: optionalPrice(input, "minPrice"),
    maxPrice: optionalPrice(input, "maxPrice"),
  };

  if (filters.from && filters.to && filters.from > filters.to) {
    throw HttpError.badRequest("from must be on or before to");
  }
  if (filters.minPrice !== undefined && filters.maxPrice !== undefined && filters.minPrice > filters.maxPrice) {
    throw HttpError.badRequest("minPrice must be less than or equal to maxPrice");
  }
  return filters;
}
