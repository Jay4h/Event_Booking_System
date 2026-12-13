import { QueryClient } from '@tanstack/react-query'
import { ApiError } from './apiClient'

/**
 * One client per app instance (tests build a fresh app, so caches never leak between them).
 * - staleTime: a page of events is reused for 30 s when you page back and forth.
 * - retry: only a network failure (no answer at all) is retried once; a server answer, 4xx or 5xx,
 *   is shown straight away with its Try again button.
 */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        retry: (failureCount, error) => error instanceof ApiError && error.status === 0 && failureCount < 1,
      },
    },
  })
}
