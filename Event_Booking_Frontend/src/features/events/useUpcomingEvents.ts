import { useEffect, useState } from 'react'
import { getErrorMessage } from '../../lib/apiClient'
import { fetchUpcomingEvents } from './eventsApi'
import type { EventItem } from './types'

type LoadState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready' }

/** Loads upcoming events once for the signed-in user. `setEvents` lets admin pages update the list in place. */
export function useUpcomingEvents(token: string | undefined) {
  const [events, setEvents] = useState<EventItem[]>([])
  const [state, setState] = useState<LoadState>({ status: 'loading' })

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
  }, [token])

  return { events, setEvents, state }
}
