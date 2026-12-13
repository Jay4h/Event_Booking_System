import { keepPreviousData, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import { useAuth } from '../auth/useAuth'
import { fetchEvent, fetchEventPage } from './eventsApi'
import type { EventItem, EventPage, EventSearchQuery } from './types'

/**
 * Query keys. Every page of every search is cached under ['events', 'page', query], so paging back
 * reuses what was loaded; a single event lives under ['events', 'detail', id].
 */
export const eventKeys = {
  all: ['events'] as const,
  page: (query: EventSearchQuery) => ['events', 'page', query] as const,
  detail: (id: string) => ['events', 'detail', id] as const,
}

/**
 * One page of search results from the server. While the next page loads, the previous one stays on
 * screen (keepPreviousData), so the grid never collapses to a skeleton between pages.
 */
export function useEventPage(query: EventSearchQuery) {
  const { session } = useAuth()
  const token = session?.token ?? ''
  return useQuery({
    queryKey: eventKeys.page(query),
    queryFn: ({ signal }) => fetchEventPage(token, query, signal),
    enabled: Boolean(token),
    placeholderData: keepPreviousData,
  })
}

/** One event, for its details page. */
export function useEvent(id: string) {
  const { session } = useAuth()
  const token = session?.token ?? ''
  return useQuery({
    queryKey: eventKeys.detail(id),
    queryFn: ({ signal }) => fetchEvent(token, id, signal),
    enabled: Boolean(token && id),
  })
}

/** Writes an event's new seat count into every cached page and its detail entry. */
export function patchSeats(queryClient: QueryClient, eventId: string, seatsAvailable: number) {
  const patch = (event: EventItem) => (event.id === eventId ? { ...event, seatsAvailable } : event)
  queryClient.setQueriesData<EventPage>({ queryKey: [...eventKeys.all, 'page'] }, (page) =>
    page ? { ...page, events: page.events.map(patch) } : page,
  )
  queryClient.setQueryData<EventItem>(eventKeys.detail(eventId), (event) => (event ? patch(event) : event))
}

/** Updates seats everywhere after the API confirms a booking or cancellation. */
export function useSeatsUpdater() {
  const queryClient = useQueryClient()
  return useCallback((eventId: string, seatsAvailable: number) => patchSeats(queryClient, eventId, seatsAvailable), [queryClient])
}
