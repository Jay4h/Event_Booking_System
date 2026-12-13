import { API_BASE_URL } from '../config/env'

const NETWORK_ERROR = "Couldn't reach the server. Check your connection and try again."
const UNEXPECTED_ERROR = 'Something went wrong. Try again.'

/** A failed API call with a message that is safe to show to the user. */
export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

/** A message that is safe to show for any thrown value: ApiError text, otherwise a generic fallback. */
export function getErrorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : UNEXPECTED_ERROR
}

async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json()
  } catch {
    return null
  }
}

function errorMessageFrom(body: unknown): string {
  if (typeof body === 'object' && body !== null && typeof (body as { error?: unknown }).error === 'string') {
    return (body as { error: string }).error
  }
  return UNEXPECTED_ERROR
}

interface RequestOptions {
  /** Sent as JSON when present. */
  body?: unknown
  /** Bearer token for protected endpoints. */
  token?: string
  /** Cancels the request (React Query aborts pages nobody is waiting for any more). */
  signal?: AbortSignal
}

/**
 * Calls the backend and returns the parsed JSON body (null for empty responses such as 204).
 * @throws ApiError for network failures (status 0) and non-2xx responses.
 */
export async function apiRequest(method: string, path: string, { body, token, signal }: RequestOptions = {}): Promise<unknown> {
  const headers: Record<string, string> = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`

  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal,
    })
  } catch (error) {
    // A cancelled request is not a network failure: let the caller (React Query) see the abort.
    if (signal?.aborted) throw error
    throw new ApiError(0, NETWORK_ERROR)
  }

  const data = await readJson(response)
  if (!response.ok) {
    throw new ApiError(response.status, errorMessageFrom(data))
  }
  return data
}

/** POSTs JSON to the backend. See apiRequest. */
export function postJson(path: string, body: unknown, token?: string): Promise<unknown> {
  return apiRequest('POST', path, { body, token })
}
