import type { EventItem, EventSearchQuery } from './types'

export type PriceFilter = 'any' | 'free' | 'under-500' | '500-1000' | 'over-1000'
export type SortOrder = EventSearchQuery['sort']
export type ResultsLayout = 'grid' | 'compact' | 'list'

/**
 * The search page's state, all of it in the URL so a view can be shared and survives a refresh:
 * q, category, price, sort, from, to (local YYYY-MM-DD days), page, per (page size) and view.
 */
export interface EventFilters {
  /** Matches the event name or venue on the server, ignoring case. */
  query: string
  /** A category, or '' for all. */
  category: string
  price: PriceFilter
  sort: SortOrder
  /** Inclusive range of local days picked in the calendar ('' when unset). */
  from: string
  to: string
  page: number
  perPage: number
  layout: ResultsLayout
}

export const PER_PAGE_OPTIONS = [12, 24, 48] as const

export const DEFAULT_FILTERS: EventFilters = {
  query: '',
  category: '',
  price: 'any',
  sort: 'date',
  from: '',
  to: '',
  page: 1,
  perPage: PER_PAGE_OPTIONS[0],
  layout: 'grid',
}

export const PRICE_OPTIONS: Array<{ value: PriceFilter; label: string }> = [
  { value: 'any', label: 'Any price' },
  { value: 'free', label: 'Free' },
  { value: 'under-500', label: 'Under ₹500' },
  { value: '500-1000', label: '₹500 – ₹1,000' },
  { value: 'over-1000', label: 'Over ₹1,000' },
]

export const SORT_OPTIONS: Array<{ value: SortOrder; label: string }> = [
  { value: 'date', label: 'Date: soonest' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
]

const LAYOUTS: readonly ResultsLayout[] = ['grid', 'compact', 'list']

/** Price buckets as the server's inclusive minPrice/maxPrice. Prices are in rupees with paise. */
const PRICE_RANGES: Record<PriceFilter, Pick<EventSearchQuery, 'minPrice' | 'maxPrice'>> = {
  any: {},
  free: { maxPrice: 0 },
  'under-500': { maxPrice: 499.99 },
  '500-1000': { minPrice: 500, maxPrice: 1000 },
  'over-1000': { minPrice: 1000.01 },
}

const DAY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/

/** Parses a local YYYY-MM-DD day, or null when it is malformed or not a real date (e.g. 2030-02-30). */
export function parseDay(text: string | null): Date | null {
  const match = text ? DAY_PATTERN.exec(text) : null
  if (!match) return null
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])]
  const date = new Date(year, month - 1, day)
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day ? date : null
}

/** Formats a date as its local YYYY-MM-DD day. */
export function formatDay(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

const isOneOf = <T extends string>(value: string | null, options: ReadonlyArray<{ value: T } | T>): value is T =>
  value !== null && options.some((option) => (typeof option === 'string' ? option : option.value) === value)

function positiveInt(text: string | null): number | null {
  const value = Number(text)
  return text !== null && Number.isInteger(value) && value >= 1 ? value : null
}

/** Reads filters from the URL; anything malformed falls back to its default. */
export function filtersFromParams(params: URLSearchParams): EventFilters {
  const price = params.get('price')
  const sort = params.get('sort')
  const view = params.get('view')
  const per = positiveInt(params.get('per'))
  const from = parseDay(params.get('from'))
  const to = from ? parseDay(params.get('to')) : null
  return {
    query: params.get('q')?.trim() ?? '',
    category: params.get('category')?.trim() ?? '',
    price: isOneOf(price, PRICE_OPTIONS) ? price : 'any',
    sort: isOneOf(sort, SORT_OPTIONS) ? sort : 'date',
    from: from ? formatDay(from) : '',
    // A "to" before "from" is ignored, leaving the single "from" day.
    to: from && to && to >= from ? formatDay(to) : '',
    page: positiveInt(params.get('page')) ?? 1,
    perPage: per !== null && (PER_PAGE_OPTIONS as readonly number[]).includes(per) ? per : DEFAULT_FILTERS.perPage,
    layout: isOneOf(view, LAYOUTS) ? view : 'grid',
  }
}

/** Writes filters to the URL, leaving out defaults so links stay short. */
export function filtersToParams(filters: EventFilters): URLSearchParams {
  const params = new URLSearchParams()
  if (filters.query.trim()) params.set('q', filters.query.trim())
  if (filters.category) params.set('category', filters.category)
  if (filters.price !== 'any') params.set('price', filters.price)
  if (filters.sort !== 'date') params.set('sort', filters.sort)
  if (filters.from) params.set('from', filters.from)
  if (filters.from && filters.to) params.set('to', filters.to)
  if (filters.page > 1) params.set('page', String(filters.page))
  if (filters.perPage !== DEFAULT_FILTERS.perPage) params.set('per', String(filters.perPage))
  if (filters.layout !== 'grid') params.set('view', filters.layout)
  return params
}

/** True when any filter that narrows the results is set (sort, paging and layout don't count). */
export function hasActiveFilters(filters: EventFilters): boolean {
  return Boolean(filters.query || filters.category || filters.from) || filters.price !== 'any'
}

/** The server query for these filters. Days become the local start and end of day, as ISO times. */
export function toSearchQuery(filters: EventFilters): EventSearchQuery {
  const from = parseDay(filters.from)
  const to = parseDay(filters.to) ?? from
  return {
    q: filters.query || undefined,
    category: filters.category || undefined,
    from: from?.toISOString(),
    to: to ? new Date(to.getFullYear(), to.getMonth(), to.getDate(), 23, 59, 59, 999).toISOString() : undefined,
    ...PRICE_RANGES[filters.price],
    sort: filters.sort,
    page: filters.page,
    limit: filters.perPage,
  }
}

/** The distinct categories in the data, alphabetically, keeping the first spelling seen. */
export function categoriesOf(events: EventItem[]): string[] {
  const seen = new Map<string, string>()
  for (const event of events) {
    const key = event.category.trim().toLowerCase()
    if (key && !seen.has(key)) seen.set(key, event.category.trim())
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b))
}
