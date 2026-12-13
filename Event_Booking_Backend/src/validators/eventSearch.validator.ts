import { HttpError } from "../errors/HttpError.js";
import { EVENT_SORTS, type EventSort, type Pagination } from "../types/event.js";

/** Search filters after validation. Every field is optional. */
export interface EventSearchFilters {
  /** Free text matched against the name or the venue. */
  q?: string;
  name?: string;
  venue?: string;
  category?: string;
  from?: Date;
  to?: Date;
  minPrice?: number;
  maxPrice?: number;
}

/** A validated search request: what to match, how to order it, and optionally which page. */
export interface EventSearchRequest {
  filters: EventSearchFilters;
  sort: EventSort;
  /** Absent when neither page nor limit was given: every match is returned. */
  pagination?: Pagination;
}

export const DEFAULT_PAGE_SIZE = 12;
export const MAX_PAGE_SIZE = 50;
/** Keeps (page - 1) * limit far inside what MongoDB's skip accepts. */
export const MAX_PAGE = 10_000;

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

/** Parses a whole number within [min, max]; undefined when absent or blank. */
function optionalInteger(query: Record<string, unknown>, key: string, min: number, max?: number): number | undefined {
  const text = optionalText(query, key);
  if (text === undefined) return undefined;

  const value = Number(text);
  if (!/^\d+$/.test(text) || !Number.isSafeInteger(value) || value < min || (max !== undefined && value > max)) {
    throw HttpError.badRequest(
      max === undefined ? `${key} must be a whole number of ${min} or more` : `${key} must be a whole number from ${min} to ${max}`,
    );
  }
  return value;
}

function parseSort(query: Record<string, unknown>): EventSort {
  const text = optionalText(query, "sort");
  if (text === undefined) return "date";
  if (!(EVENT_SORTS as readonly string[]).includes(text)) {
    throw HttpError.badRequest(`sort must be one of: ${EVENT_SORTS.join(", ")}`);
  }
  return text as EventSort;
}

/** Pagination applies only when page or limit is given; the other then takes its default. */
function parsePagination(query: Record<string, unknown>): Pagination | undefined {
  const page = optionalInteger(query, "page", 1, MAX_PAGE);
  const limit = optionalInteger(query, "limit", 1, MAX_PAGE_SIZE);
  if (page === undefined && limit === undefined) return undefined;
  return { page: page ?? 1, limit: limit ?? DEFAULT_PAGE_SIZE };
}

/**
 * Validates search query parameters: filters, sort order and optional pagination.
 * @throws HttpError 400 for unparseable dates, prices, page or limit, an unknown sort,
 * a repeated parameter, or a range whose start is after its end.
 */
export function parseEventSearch(query: unknown): EventSearchRequest {
  const input = typeof query === "object" && query !== null ? (query as Record<string, unknown>) : {};

  const filters: EventSearchFilters = {
    q: optionalText(input, "q"),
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
  return { filters, sort: parseSort(input), pagination: parsePagination(input) };
}
