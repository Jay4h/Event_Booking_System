import { vi, type Mock } from 'vitest'

export interface ApiEvent {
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

export interface ApiBooking {
  id: string
  userId: string
  tickets: number
  unitPrice: number
  totalPrice: number
  status: 'confirmed' | 'cancelled'
  bookedAt: string
  cancelledAt: string | null
  event: Pick<ApiEvent, 'id' | 'code' | 'name' | 'venue' | 'category' | 'startsAt'>
}

interface RecordedRequest {
  method: string
  path: string
  /** Query string parameters, e.g. page and limit on /api/events/search. */
  params: URLSearchParams
  headers: Headers
  body: unknown
}

interface Override {
  method: string
  path?: string
  respond: (request: RecordedRequest) => Promise<Response>
}

/** Mirrors GET /api/events/search on the backend: filters, sort, optional paging, and categories. */
function searchEvents(events: ApiEvent[], params: URLSearchParams) {
  const now = Date.now()
  const text = (key: string) => params.get(key)?.trim().toLowerCase() ?? ''
  const q = text('q')
  const category = text('category')
  const from = params.get('from') ? new Date(params.get('from')!).getTime() : undefined
  const to = params.get('to') ? new Date(params.get('to')!).getTime() : undefined
  const minPrice = params.get('minPrice') !== null ? Number(params.get('minPrice')) : undefined
  const maxPrice = params.get('maxPrice') !== null ? Number(params.get('maxPrice')) : undefined
  const upcoming = events.filter((event) => new Date(event.startsAt).getTime() > now)

  const matches = upcoming.filter((event) => {
    const startsAt = new Date(event.startsAt).getTime()
    if (q && !event.name.toLowerCase().includes(q) && !event.venue.toLowerCase().includes(q)) return false
    if (category && event.category.toLowerCase() !== category) return false
    if (from !== undefined && startsAt < from) return false
    if (to !== undefined && startsAt > to) return false
    if (minPrice !== undefined && event.price < minPrice) return false
    if (maxPrice !== undefined && event.price > maxPrice) return false
    return true
  })
  const sort = params.get('sort') ?? 'date'
  const byDate = (a: ApiEvent, b: ApiEvent) => a.startsAt.localeCompare(b.startsAt) || a.id.localeCompare(b.id)
  matches.sort((a, b) => (sort === 'price-asc' ? a.price - b.price : sort === 'price-desc' ? b.price - a.price : 0) || byDate(a, b))

  const seen = new Map<string, string>()
  for (const event of upcoming) if (!seen.has(event.category.toLowerCase())) seen.set(event.category.toLowerCase(), event.category)
  const categories = [...seen.values()].sort((a, b) => a.localeCompare(b))

  if (!params.has('page') && !params.has('limit')) return { events: matches, total: matches.length, categories }
  const page = Number(params.get('page') ?? 1)
  const limit = Number(params.get('limit') ?? 12)
  const start = (page - 1) * limit
  return {
    events: matches.slice(start, start + limit),
    total: matches.length,
    page,
    limit,
    totalPages: Math.max(1, Math.ceil(matches.length / limit)),
    categories,
  }
}

function jsonResponse(status: number, body?: unknown): Response {
  if (body === undefined) return new Response(null, { status })
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

/**
 * In-memory stand-in for the events and bookings API (routes as in the assessment spec), installed as global fetch.
 * It keeps its own data so creates, edits, deletes and bookings show up in later GETs,
 * and records every request so tests can count them.
 */
export function installFakeEventsApi(initialEvents: ApiEvent[], initialBookings: ApiBooking[] = []) {
  // Copies, so bookings that change seats never leak into the caller's fixtures or other tests.
  let events = initialEvents.map((event) => ({ ...event }))
  let bookings = initialBookings.map((booking) => ({ ...booking, event: { ...booking.event } }))
  let nextId = 1
  const requests: RecordedRequest[] = []
  /** Responses queued by a test, used before the default behavior. */
  const overrides: Override[] = []

  /** What the real backend would do for this request. */
  function defaultResponse({ method, path, params, body }: RecordedRequest): Response {
    if (method === 'GET' && path === '/api/events/search') return jsonResponse(200, searchEvents(events, params))
    if (method === 'POST' && path === '/api/auth/logout') return jsonResponse(204)
    if (method === 'GET' && path === '/api/bookings/me') return jsonResponse(200, { bookings })

    const cancelMatch = /^\/api\/bookings\/([^/]+)\/cancel$/.exec(path)
    if (method === 'POST' && cancelMatch) {
      const booking = bookings.find((item) => item.id === cancelMatch[1])
      if (!booking) return jsonResponse(404, { error: 'Booking not found' })
      if (booking.status === 'cancelled') return jsonResponse(409, { error: 'This booking is already cancelled' })
      const cancelled: ApiBooking = { ...booking, status: 'cancelled', cancelledAt: new Date().toISOString() }
      bookings = bookings.map((item) => (item.id === booking.id ? cancelled : item))
      const event = events.find((item) => item.id === booking.event.id)
      if (event) event.seatsAvailable += booking.tickets
      return jsonResponse(200, { booking: cancelled, seatsAvailable: event?.seatsAvailable ?? null })
    }

    const actionMatch = /^\/api\/events\/([^/]+)\/(book|add-seats)$/.exec(path)
    if (method === 'POST' && actionMatch) {
      const event = events.find((item) => item.id === actionMatch[1])
      if (!event) return jsonResponse(404, { error: 'Event not found' })

      if (actionMatch[2] === 'add-seats') {
        event.seatsAvailable += (body as { seats: number }).seats
        return jsonResponse(200, { event })
      }

      const { tickets } = body as { tickets: number }
      if (tickets > event.seatsAvailable) {
        return jsonResponse(409, { error: `Only ${event.seatsAvailable} seats left` })
      }
      event.seatsAvailable -= tickets
      const { id, code, name, venue, category, startsAt } = event
      const booking: ApiBooking = {
        id: `booking-${nextId++}`,
        userId: '64b7f0c2a1b2c3d4e5f60718',
        tickets,
        unitPrice: event.price,
        totalPrice: event.price * tickets,
        status: 'confirmed',
        bookedAt: new Date().toISOString(),
        cancelledAt: null,
        event: { id, code, name, venue, category, startsAt },
      }
      bookings = [booking, ...bookings]
      return jsonResponse(201, { booking, seatsAvailable: event.seatsAvailable })
    }

    const match = /^\/api\/events(?:\/([^/]+))?$/.exec(path)
    if (!match) return jsonResponse(404, { error: 'Not found' })
    const id = match[1]

    if (method === 'GET' && id) {
      const event = events.find((item) => item.id === id)
      return event ? jsonResponse(200, { event }) : jsonResponse(404, { error: 'Event not found' })
    }
    if (method === 'GET' && !id) {
      const upcoming = [...events].sort((a, b) => a.startsAt.localeCompare(b.startsAt))
      return jsonResponse(200, { events: upcoming })
    }
    if (method === 'POST' && !id) {
      const created: ApiEvent = { id: `new-${nextId++}`, ...(body as Omit<ApiEvent, 'id'>) }
      events.push(created)
      return jsonResponse(201, { event: created })
    }
    if (method === 'PUT' && id) {
      const updated: ApiEvent = { id, ...(body as Omit<ApiEvent, 'id'>) }
      events = events.map((event) => (event.id === id ? updated : event))
      return jsonResponse(200, { event: updated })
    }
    if (method === 'DELETE' && id) {
      events = events.filter((event) => event.id !== id)
      return jsonResponse(204)
    }
    return jsonResponse(405, { error: 'Method not allowed' })
  }

  const fetchMock: Mock<typeof fetch> = vi.fn<typeof fetch>(async (input, init) => {
    const url = new URL(String(input), 'http://localhost')
    const method = (init?.method ?? 'GET').toUpperCase()
    const body = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined
    const request: RecordedRequest = { method, path: url.pathname, params: url.searchParams, headers: new Headers(init?.headers), body }
    requests.push(request)

    const overrideIndex = overrides.findIndex(
      (override) => override.method === method && (override.path === undefined || override.path === request.path),
    )
    if (overrideIndex >= 0) {
      const [override] = overrides.splice(overrideIndex, 1)
      return override.respond(request)
    }
    return defaultResponse(request)
  })

  vi.stubGlobal('fetch', fetchMock)

  return {
    fetchMock,
    /** Requests with the given method, optionally only those to an exact path. */
    requests(method: string, path?: string) {
      return requests.filter((request) => request.method === method && (path === undefined || request.path === path))
    },
    /** The next matching request gets this response instead of the default. */
    respondOnce(method: string, status: number, body?: unknown, path?: string) {
      overrides.push({ method, path, respond: async () => jsonResponse(status, body) })
    },
    /** The next matching request stays pending until release(), then gets the default response. */
    holdNext(method: string, path?: string) {
      let release: () => void = () => {}
      overrides.push({
        method,
        path,
        respond: (request) =>
          new Promise<Response>((resolve) => {
            release = () => resolve(defaultResponse(request))
          }),
      })
      return { release: () => release() }
    },
  }
}
