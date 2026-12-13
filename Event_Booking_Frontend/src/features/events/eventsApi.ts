import { ApiError, apiRequest } from '../../lib/apiClient'
import type { EventInput, EventItem } from './types'

const UNEXPECTED_RESPONSE = 'Unexpected response from the server. Try again.'
const pendingEventRequests = new Map<string, Promise<EventItem[]>>()

function isEventItem(value: unknown): value is EventItem {
  if (typeof value !== 'object' || value === null) return false
  const event = value as Record<string, unknown>
  return (
    typeof event.id === 'string' &&
    typeof event.code === 'string' &&
    typeof event.name === 'string' &&
    typeof event.venue === 'string' &&
    typeof event.category === 'string' &&
    typeof event.startsAt === 'string' &&
    typeof event.price === 'number' &&
    typeof event.seatsAvailable === 'number'
  )
}

function readEvent(data: unknown): EventItem {
  const event = (data as { event?: unknown } | null)?.event
  if (!isEventItem(event)) throw new ApiError(502, UNEXPECTED_RESPONSE)
  return event
}

/** Upcoming events, soonest first. */
export async function fetchUpcomingEvents(token: string): Promise<EventItem[]> {
  const pendingRequest = pendingEventRequests.get(token)
  if (pendingRequest) return pendingRequest

  const request = apiRequest('GET', '/api/events', { token }).then((data) => {
    const events = (data as { events?: unknown } | null)?.events
    if (!Array.isArray(events) || !events.every(isEventItem)) throw new ApiError(502, UNEXPECTED_RESPONSE)
    return events
  })

  pendingEventRequests.set(token, request)
  const clearPendingRequest = () => {
    if (pendingEventRequests.get(token) === request) pendingEventRequests.delete(token)
  }
  void request.then(clearPendingRequest, clearPendingRequest)

  return request
}

/** Admin only. */
export async function createEvent(token: string, input: EventInput): Promise<EventItem> {
  return readEvent(await apiRequest('POST', '/api/events', { token, body: input }))
}

/** Admin only. */
export async function updateEvent(token: string, id: string, input: EventInput): Promise<EventItem> {
  return readEvent(await apiRequest('PUT', `/api/events/${encodeURIComponent(id)}`, { token, body: input }))
}

/** Admin only. */
export async function deleteEvent(token: string, id: string): Promise<void> {
  await apiRequest('DELETE', `/api/events/${encodeURIComponent(id)}`, { token })
}

/** Admin only. POST /api/events/:id/add-seats; returns the updated event. */
export async function addSeats(token: string, id: string, seats: number): Promise<EventItem> {
  return readEvent(await apiRequest('POST', `/api/events/${encodeURIComponent(id)}/add-seats`, { token, body: { seats } }))
}
