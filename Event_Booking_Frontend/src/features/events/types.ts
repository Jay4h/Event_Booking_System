/** An event as returned by the API. `startsAt` is an ISO date-time string. */
export interface EventItem {
  id: string
  code: string
  name: string
  venue: string
  category: string
  startsAt: string
  price: number
  seatsAvailable: number
  image?: string | null
}

/** What an admin sends to create or update an event. */
export type EventInput = Omit<EventItem, 'id'>

/** Raw form values: every field is text, exactly as typed. */
export interface EventFormValues {
  code: string
  name: string
  venue: string
  category: string
  /** A datetime-local value, e.g. "2030-06-15T19:30", in the browser's time zone. */
  startsAt: string
  price: string
  seatsAvailable: string
  image: string
}

/** Server-side search query for GET /api/events/search (paged). */
export interface EventSearchQuery {
  q?: string
  category?: string
  /** ISO date-times: local start and end of the picked days. */
  from?: string
  to?: string
  minPrice?: number
  maxPrice?: number
  sort: 'date' | 'price-asc' | 'price-desc'
  page: number
  limit: number
}

/** One page of search results, plus the categories of every upcoming event. */
export interface EventPage {
  events: EventItem[]
  total: number
  page: number
  limit: number
  totalPages: number
  categories: string[]
}
