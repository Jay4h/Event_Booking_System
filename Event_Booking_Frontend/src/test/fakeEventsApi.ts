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
}

interface RecordedRequest {
  method: string
  path: string
  headers: Headers
  body: unknown
}

function jsonResponse(status: number, body?: unknown): Response {
  if (body === undefined) return new Response(null, { status })
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

/**
 * In-memory stand-in for the events API, installed as global fetch.
 * It keeps its own list so creates, edits and deletes show up in later GETs,
 * and records every request so tests can count them.
 */
export function installFakeEventsApi(initialEvents: ApiEvent[]) {
  let events = [...initialEvents]
  let nextId = 1
  const requests: RecordedRequest[] = []
  /** Responses queued by a test, used before the default behavior. */
  const overrides: Array<{ method: string; respond: () => Promise<Response> }> = []

  const fetchMock: Mock<typeof fetch> = vi.fn<typeof fetch>(async (input, init) => {
    const url = new URL(String(input), 'http://localhost')
    const method = (init?.method ?? 'GET').toUpperCase()
    const body = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined
    requests.push({ method, path: url.pathname, headers: new Headers(init?.headers), body })

    const overrideIndex = overrides.findIndex((override) => override.method === method)
    if (overrideIndex >= 0) {
      const [override] = overrides.splice(overrideIndex, 1)
      return override.respond()
    }

    const match = /^\/api\/events(?:\/([^/]+))?$/.exec(url.pathname)
    if (!match) return jsonResponse(404, { error: 'Not found' })
    const id = match[1]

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
  })

  vi.stubGlobal('fetch', fetchMock)

  return {
    fetchMock,
    /** Requests with the given method, optionally only those to an exact path. */
    requests(method: string, path?: string) {
      return requests.filter((request) => request.method === method && (path === undefined || request.path === path))
    },
    /** The next request with this method gets this response instead of the default. */
    respondOnce(method: string, status: number, body?: unknown) {
      overrides.push({ method, respond: async () => jsonResponse(status, body) })
    },
    /** The next request with this method stays pending until release() is called. */
    holdNext(method: string) {
      let release: () => void = () => {}
      overrides.push({
        method,
        respond: () =>
          new Promise<Response>((resolve) => {
            release = () => {
              const created: ApiEvent = { id: `held-${nextId++}`, ...(requests.at(-1)?.body as Omit<ApiEvent, 'id'>) }
              events.push(created)
              resolve(jsonResponse(201, { event: created }))
            }
          }),
      })
      return { release: () => release() }
    },
  }
}
