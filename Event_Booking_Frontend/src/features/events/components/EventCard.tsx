import { MapMarker } from '@primeicons/react/map-marker'
import { Button } from '@primereact/ui/button'
import type { MouseEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { categoryIcon } from '../../../components/ui/categoryIcon'
import { MediaPlaceholder } from '../../../components/ui/StatePanel'
import { formatEventWhen, formatMoney, seatsLabel } from '../../../lib/format'
import { eventPath } from '../../../routes/paths'
import type { ResultsLayout } from '../eventFilters'
import type { EventItem } from '../types'

interface EventCardProps {
  event: EventItem
  /** Omit to show the card without a Book button (e.g. the landing page's featured row). */
  onBook?: (event: EventItem) => void
  layout?: ResultsLayout
}

/**
 * Event card. A click anywhere on it opens the event page; keyboard and screen-reader users get
 * the same through the title link. The Book button books instead of navigating.
 */
export function EventCard({ event, onBook, layout = 'grid' }: EventCardProps) {
  const navigate = useNavigate()
  const soldOut = event.seatsAvailable === 0
  const isList = layout === 'list'

  function openEvent(clickEvent: MouseEvent<HTMLElement>) {
    // Links and buttons inside the card do their own thing.
    if ((clickEvent.target as HTMLElement).closest('a, button')) return
    navigate(eventPath(event.id))
  }

  return (
    <article
      onClick={openEvent}
      className={`event-card card flex h-full cursor-pointer overflow-hidden ${isList ? 'flex-col sm:flex-row' : 'flex-col'}`}
    >
      <div
        className={`event-media relative shrink-0 overflow-hidden bg-media ${
          isList ? 'aspect-video sm:aspect-auto sm:w-56' : layout === 'compact' ? 'aspect-[2/1]' : 'aspect-video'
        }`}
      >
        {event.image ? (
          <img src={event.image} alt="" className="h-full w-full object-cover" />
        ) : (
          <MediaPlaceholder icon={categoryIcon(event.category)} className="absolute inset-0" />
        )}
        {soldOut && <span className="badge badge-sold-out absolute top-3 left-3 px-2.5 py-0.5">Sold out</span>}
      </div>
      <div className={`flex flex-1 flex-col gap-1.5 ${layout === 'compact' ? 'px-3 pt-2.5 pb-3' : 'px-4 pt-3.5 pb-4'}`}>
        <p className="text-[13px] font-semibold text-brand">{formatEventWhen(event.startsAt)}</p>
        <h3 className={`line-clamp-2 leading-snug font-semibold ${layout === 'compact' ? 'text-sm' : 'text-base'}`}>
          <Link to={eventPath(event.id)} className="text-ink no-underline hover:text-brand-hover">
            {event.name}
          </Link>
        </h3>
        <p className="flex items-center gap-1.5 text-[13px] text-ink-secondary">
          <MapMarker aria-hidden="true" className="size-3.5 shrink-0" />
          <span className="truncate">{event.venue}</span>
        </p>
        <div className="mt-auto flex items-center justify-between gap-2 pt-2.5">
          <div className="flex flex-col">
            {event.price === 0 ? (
              <span className="badge badge-free self-start">FREE</span>
            ) : (
              <span className={`text-[15px] font-bold ${soldOut ? 'text-ink-muted' : ''}`}>{formatMoney(event.price)}</span>
            )}
            <span className="text-xs text-ink-secondary">{soldOut ? 'No seats left' : `${seatsLabel(event.seatsAvailable)} left`}</span>
          </div>
          {onBook &&
            (soldOut ? (
              <Button type="button" size="small" severity="secondary" disabled>
                Sold out
              </Button>
            ) : (
              <Button type="button" size="small" aria-label={`Book ${event.name}`} onClick={() => onBook(event)}>
                Book
              </Button>
            ))}
        </div>
      </div>
    </article>
  )
}
