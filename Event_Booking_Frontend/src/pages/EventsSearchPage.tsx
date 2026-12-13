import { Search } from '@primeicons/react/search'
import { Button } from '@primereact/ui/button'
import { IconField } from '@primereact/ui/iconfield'
import { InputText } from '@primereact/ui/inputtext'
import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react'
import { useSearchParams } from 'react-router'
import { Select } from '../components/ui/Select'
import { StatePanel } from '../components/ui/StatePanel'
import { useAuth } from '../features/auth/useAuth'
import { QuickBookDialog } from '../features/bookings/components/QuickBookDialog'
import { useBookingToast } from '../features/bookings/useBookingToast'
import { DateRangeFilter } from '../features/events/components/DateRangeFilter'
import { EventGrid, EventGridSkeleton } from '../features/events/components/EventGrid'
import { LayoutToggle } from '../features/events/components/LayoutToggle'
import { ResultsPaginator } from '../features/events/components/ResultsPaginator'
import {
  DEFAULT_FILTERS,
  filtersFromParams,
  filtersToParams,
  hasActiveFilters,
  PRICE_OPTIONS,
  SORT_OPTIONS,
  toSearchQuery,
  type EventFilters,
  type PriceFilter,
  type SortOrder,
} from '../features/events/eventFilters'
import { useEventPage, useSeatsUpdater } from '../features/events/eventQueries'
import type { EventItem } from '../features/events/types'

/**
 * Search events: one filter bar (search, category, dates, price, sort), a layout switch, and
 * server-paged results. Every filter lives in the URL; changing a filter goes back to page 1.
 * Pages come from React Query, so a page already seen is shown from the cache.
 */
export function EventsSearchPage() {
  const { session } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const filters = useMemo(() => filtersFromParams(searchParams), [searchParams])
  const query = useMemo(() => toSearchQuery(filters), [filters])
  const { data, isPending, isError, isPlaceholderData, refetch } = useEventPage(query)
  const [bookingEvent, setBookingEvent] = useState<EventItem | null>(null)
  const updateSeats = useSeatsUpdater()
  const announceBooking = useBookingToast()

  // Draft filter controls: applied to the URL (and search API) only when the Search button is clicked.
  const [queryInput, setQueryInput] = useState(filters.query)
  const [categoryInput, setCategoryInput] = useState(filters.category)
  const [fromInput, setFromInput] = useState(filters.from)
  const [toInput, setToInput] = useState(filters.to)
  const [priceInput, setPriceInput] = useState<PriceFilter>(filters.price)
  const [syncedFilters, setSyncedFilters] = useState(filters)
  if (
    filters.query !== syncedFilters.query ||
    filters.category !== syncedFilters.category ||
    filters.from !== syncedFilters.from ||
    filters.to !== syncedFilters.to ||
    filters.price !== syncedFilters.price
  ) {
    setSyncedFilters(filters)
    setQueryInput(filters.query)
    setCategoryInput(filters.category)
    setFromInput(filters.from)
    setToInput(filters.to)
    setPriceInput(filters.price)
  }

  // A page past the end (old link, events removed since) jumps to the last page that has results.
  const lastPage = data && !isPlaceholderData ? data.totalPages : undefined
  useEffect(() => {
    if (lastPage !== undefined && filters.page > lastPage) {
      setSearchParams(filtersToParams({ ...filters, page: lastPage }), { replace: true })
    }
  }, [lastPage, filters, setSearchParams])

  function update(patch: Partial<EventFilters>, { keepPage = false } = {}) {
    setSearchParams(filtersToParams({ ...filters, ...patch, ...(keepPage ? {} : { page: 1 }) }), { replace: true })
  }

  function clearFilters() {
    setQueryInput('')
    setCategoryInput('')
    setFromInput('')
    setToInput('')
    setPriceInput(DEFAULT_FILTERS.price)
    setSearchParams(filtersToParams({ ...DEFAULT_FILTERS, sort: filters.sort, perPage: filters.perPage, layout: filters.layout }), { replace: true })
  }

  function handleSearch(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault()
    update({
      query: queryInput.trim(),
      category: categoryInput,
      from: fromInput,
      to: toInput,
      price: priceInput,
    })
  }

  const hasDraftFilters = Boolean(queryInput.trim() || categoryInput || fromInput || toInput || priceInput !== DEFAULT_FILTERS.price)

  const categories = data?.categories ?? []
  const categoryOptions = [{ value: '', label: 'All categories' }, ...categories.map((category) => ({ value: category, label: category }))]
  const total = data?.total ?? 0

  return (
    <main className="page-container flex flex-col gap-5 pt-7 pb-14">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-[-0.02em] sm:text-3xl">Search events</h1>
        <p className="text-ink-secondary">Filter by what, when and how much, then book in a minute.</p>
      </div>

      <section aria-label="Filters" className="flex flex-col gap-3 border-b border-divider pb-5">
        <form role="search" onSubmit={handleSearch} className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5 lg:items-center">
          <IconField.Root className="min-w-0 w-full">
            <IconField.Inset>
              <Search aria-hidden="true" />
            </IconField.Inset>
            <InputText
              type="search"
              name="q"
              size="small"
              fluid
              aria-label="Search events"
              placeholder="Event name or venue"
              value={queryInput}
              onChange={(changeEvent: ChangeEvent<HTMLInputElement>) => setQueryInput(changeEvent.target.value)}
            />
          </IconField.Root>
          <Select
            ariaLabel="Category"
            value={categoryInput}
            options={categoryOptions}
            onChange={setCategoryInput}
            className="w-full min-w-0"
          />
          <DateRangeFilter
            className="w-full min-w-0"
            from={fromInput}
            to={toInput}
            onChange={({ from, to }) => {
              setFromInput(from)
              setToInput(to)
            }}
          />
          <Select
            ariaLabel="Price"
            value={priceInput}
            options={PRICE_OPTIONS}
            onChange={(price) => setPriceInput(price as PriceFilter)}
            className="w-full min-w-0"
          />
          <Button type="submit" size="small" className="w-full">
            Search
          </Button>
        </form>

        {(hasActiveFilters(filters) || hasDraftFilters) && (
          <Button type="button" size="small" variant="text" onClick={clearFilters} className="self-start">
            Clear filters
          </Button>
        )}
      </section>

      <section aria-labelledby="results-heading" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-baseline gap-3">
            <h2 id="results-heading" className="text-lg font-bold">
              Results
            </h2>
            {data && (
              <p aria-live="polite" className="text-sm text-ink-secondary">
                {total} {total === 1 ? 'event' : 'events'}
              </p>
            )}
          </div>
          <div className="ml-auto flex items-center gap-2.5">
            {/* Sorting reorders the results, so unlike the filters above it applies straight away. */}
            <Select ariaLabel="Sort by" value={filters.sort} options={SORT_OPTIONS} onChange={(sort) => update({ sort: sort as SortOrder })} />
            <LayoutToggle value={filters.layout} onChange={(layout) => update({ layout }, { keepPage: true })} />
          </div>
        </div>

        {isPending && <EventGridSkeleton layout={filters.layout} />}
        {isError && !data && (
          <StatePanel
            tone="error"
            icon="alert"
            title="We couldn’t load events"
            message="Check your connection and try again."
            action={
              <Button type="button" size="small" onClick={() => void refetch()}>
                Try again
              </Button>
            }
          />
        )}
        {data && data.events.length === 0 && (
          <StatePanel
            icon="search"
            title="No events match these filters"
            message="Try a wider date range or another category."
            action={
              <Button type="button" size="small" severity="secondary" variant="outlined" onClick={clearFilters}>
                Clear filters
              </Button>
            }
          />
        )}
        {data && data.events.length > 0 && (
          <div aria-busy={isPlaceholderData} className={isPlaceholderData ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
            <EventGrid events={data.events} label="Events" layout={filters.layout} onBook={setBookingEvent} />
          </div>
        )}
        {data && total > 0 && (
          <ResultsPaginator
            page={filters.page}
            perPage={filters.perPage}
            total={total}
            onPageChange={(page) => update({ page }, { keepPage: true })}
            onPerPageChange={(perPage) => update({ perPage })}
          />
        )}
      </section>

      {bookingEvent && session && (
        <QuickBookDialog
          event={bookingEvent}
          token={session.token}
          onClose={() => setBookingEvent(null)}
          onBooked={(result, tickets) => {
            if (result.seatsAvailable !== null) updateSeats(bookingEvent.id, result.seatsAvailable)
            setBookingEvent(null)
            announceBooking(bookingEvent.name, tickets)
          }}
        />
      )}
    </main>
  )
}
