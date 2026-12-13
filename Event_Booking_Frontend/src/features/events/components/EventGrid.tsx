import { EventCardSkeleton } from '../../../components/ui/StatePanel'
import type { ResultsLayout } from '../eventFilters'
import type { EventItem } from '../types'
import { EventCard } from './EventCard'

/** Grid: 272px minimum cards (4 / 3 / 2 / 1 a row). Compact: 200px cards, more a row. List: one a row. */
const LAYOUT_CLASSES: Record<ResultsLayout, string> = {
  grid: 'grid grid-cols-[repeat(auto-fill,minmax(min(100%,272px),1fr))] gap-6',
  compact: 'grid grid-cols-[repeat(auto-fill,minmax(min(100%,200px),1fr))] gap-4',
  list: 'grid grid-cols-1 gap-4',
}

interface EventGridProps {
  events: EventItem[]
  label: string
  onBook?: (event: EventItem) => void
  layout?: ResultsLayout
}

export function EventGrid({ events, label, onBook, layout = 'grid' }: EventGridProps) {
  return (
    <ul aria-label={label} data-layout={layout} className={LAYOUT_CLASSES[layout]}>
      {events.map((event) => (
        <li key={event.id}>
          <EventCard event={event} onBook={onBook} layout={layout} />
        </li>
      ))}
    </ul>
  )
}

export function EventGridSkeleton({ count = 8, layout = 'grid' }: { count?: number; layout?: ResultsLayout }) {
  return (
    <section aria-label="Loading events" aria-busy="true" className={LAYOUT_CLASSES[layout]}>
      {Array.from({ length: count }, (_, index) => (
        <EventCardSkeleton key={index} />
      ))}
    </section>
  )
}
