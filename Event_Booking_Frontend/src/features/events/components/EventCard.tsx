import type { ReactNode } from 'react'
import type { EventItem } from '../types'

const dateFormatter = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

function formatPrice(price: number): string {
  return price === 0 ? 'Free' : price.toLocaleString(undefined, { maximumFractionDigits: 2 })
}

interface EventCardProps {
  event: EventItem
  /** Extra controls, such as admin actions. */
  actions?: ReactNode
}

export function EventCard({ event, actions }: EventCardProps) {
  return (
    <article className="flex flex-col gap-4 rounded-lg border border-line bg-surface p-5 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">{event.category}</p>
        <h3 className="mt-1 text-lg font-semibold text-ink">{event.name}</h3>
        <dl className="mt-2 grid gap-x-4 gap-y-1 text-sm text-ink-muted sm:grid-cols-2">
          <div>
            <dt className="sr-only">When</dt>
            <dd>
              <time dateTime={event.startsAt}>{dateFormatter.format(new Date(event.startsAt))}</time>
            </dd>
          </div>
          <div>
            <dt className="sr-only">Venue</dt>
            <dd>{event.venue}</dd>
          </div>
          <div>
            <dt className="sr-only">Price</dt>
            <dd>Price: {formatPrice(event.price)}</dd>
          </div>
          <div>
            <dt className="sr-only">Seats available</dt>
            <dd>{event.seatsAvailable} seats left</dd>
          </div>
        </dl>
      </div>
      {actions && <div className="flex shrink-0 gap-2">{actions}</div>}
    </article>
  )
}
