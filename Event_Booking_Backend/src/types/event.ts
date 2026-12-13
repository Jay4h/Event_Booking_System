/** Event fields an admin provides when creating or updating an event. */
export interface EventInput {
  code: string;
  name: string;
  venue: string;
  category: string;
  startsAt: Date;
  price: number;
  seatsAvailable: number;
  image: string | null;
}

/** Event as returned by the API. Dates are ISO strings. */
export interface PublicEvent {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  price: number;
  seatsAvailable: number;
  image: string | null;
}

/** Result orderings accepted by event search. */
export const EVENT_SORTS = ["date", "price-asc", "price-desc"] as const;
export type EventSort = (typeof EVENT_SORTS)[number];

/** Which slice of the results to return. */
export interface Pagination {
  page: number;
  limit: number;
}

/** Search response without pagination: every match. */
export interface EventSearchResult {
  events: PublicEvent[];
  /** Number of events matching the filters. */
  total: number;
  /** Distinct categories of every upcoming event, regardless of filters. */
  categories: string[];
}

/** Search response for one page of matches. */
export interface PaginatedEventSearchResult extends EventSearchResult, Pagination {
  totalPages: number;
}
