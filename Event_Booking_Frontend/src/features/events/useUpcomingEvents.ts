import { useCallback, useEffect, useState } from 'react'
import { getErrorMessage } from '../../lib/apiClient'
import { fetchUpcomingEvents } from './eventsApi'
import type { EventItem } from './types'

type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready' }

/**
 * Loads upcoming events for the signed-in user. `setEvents` lets pages update the list in place
 * (after a booking or an admin change); `reload` fetches again, for a Try again button.
 */
export function useUpcomingEvents(token: string | undefined) {
  const [events, setEvents] = useState<EventItem[]>([])
  const [state, setState] = useState<LoadState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!token) return
    let cancelled = false

    fetchUpcomingEvents(token)
      .then((loaded) => {
        if (cancelled) return
        setEvents(loaded)
        setState({ status: 'ready' })
      })
      .catch((error: unknown) => {
        if (!cancelled) setState({ status: 'error', message: getErrorMessage(error) })
      })

    return () => {
      cancelled = true
    }
  }, [token, attempt])

  const reload = useCallback(() => {
    setState({ status: 'loading' })
    setAttempt((current) => current + 1)
  }, [])

  return { events, setEvents, state, reload }
}
