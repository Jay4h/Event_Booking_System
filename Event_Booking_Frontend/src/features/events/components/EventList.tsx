import type { ReactNode } from 'react'
import type { EventItem } from '../types'
import { EventCard } from './EventCard'

interface EventListProps {
  events: EventItem[]
  /** Accessible name for the list. */
  label: string
  emptyMessage?: string
  /** Per-event controls, such as admin actions. */
  renderActions?: (event: EventItem) => ReactNode
}

export function EventList({ events, label, emptyMessage = 'No upcoming events yet.', renderActions }: EventListProps) {
  if (events.length === 0) {
    return <p className="rounded-lg border border-dashed border-line-strong p-6 text-center text-ink-muted">{emptyMessage}</p>
  }

  return (
    <ul aria-label={label} className="space-y-3">
      {events.map((event) => (
        <li key={event.id}>
          <EventCard event={event} actions={renderActions?.(event)} />
        </li>
      ))}
    </ul>
  )
}
