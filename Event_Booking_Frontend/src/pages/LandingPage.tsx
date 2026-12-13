import { ArrowRight } from '@primeicons/react/arrow-right'
import { Search } from '@primeicons/react/search'
import { Button } from '@primereact/ui/button'
import { IconField } from '@primereact/ui/iconfield'
import { InputText } from '@primereact/ui/inputtext'
import { useState, type ChangeEvent, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { StatePanel } from '../components/ui/StatePanel'
import { EventGrid, EventGridSkeleton } from '../features/events/components/EventGrid'
import { useEventPage } from '../features/events/eventQueries'
import type { EventSearchQuery } from '../features/events/types'
import { FaqAccordion } from '../features/landing/FaqAccordion'
import { HowItWorks } from '../features/landing/HowItWorks'
import { PhoneMockups } from '../features/landing/PhoneMockups'
import { ROUTES } from '../routes/paths'

/** The next ten upcoming events feed the featured grid: one small request. */
const UPCOMING: EventSearchQuery = { sort: 'date', page: 1, limit: 10 }
const FEATURED_COUNT = 4

/**
 * Home page: a hero with the only search box and phone previews, the next events,
 * how it works, and an FAQ. Filtering and paging live on Search events.
 */
export function LandingPage() {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const { data, isPending, isError, refetch } = useEventPage(UPCOMING)

  function handleSearch(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault()
    const text = query.trim()
    navigate(text ? `${ROUTES.events}?q=${encodeURIComponent(text)}` : ROUTES.events)
  }

  const events = data?.events ?? []

  return (
    <main>
      <section aria-labelledby="hero-heading" className="bg-surface-2">
        <div className="page-container grid items-center gap-10 py-10 sm:py-14 lg:grid-cols-[1fr_auto]">
          <div className="flex flex-col gap-5">
            <div className="flex max-w-3xl flex-col gap-2">
              <h1 id="hero-heading" className="text-3xl leading-tight font-bold tracking-[-0.02em] sm:text-5xl">
                Find something <mark className="rounded bg-accent px-1.5 text-ink">happening</mark> this week
              </h1>
              <p className="text-base text-ink-secondary sm:text-lg">
                Concerts, conferences, matches and plays. Book your seats in under a minute.
              </p>
            </div>
            <form role="search" onSubmit={handleSearch} className="flex max-w-2xl flex-wrap gap-2">
              <IconField.Root className="min-w-0 flex-[1_1_280px]">
                <IconField.Inset>
                  <Search aria-hidden="true" />
                </IconField.Inset>
                <InputText
                  type="search"
                  name="q"
                  size="small"
                  fluid
                  aria-label="Search events"
                  placeholder="Event name or venue"
                  value={query}
                  onChange={(changeEvent: ChangeEvent<HTMLInputElement>) => setQuery(changeEvent.target.value)}
                />
              </IconField.Root>
              <Button type="submit" size="small">
                Search events
              </Button>
            </form>
          </div>
          <PhoneMockups />
        </div>
      </section>

      <div className="page-container flex flex-col gap-12 pt-10 pb-14">
        <section aria-labelledby="featured-heading" className="flex flex-col gap-4">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h2 id="featured-heading" className="text-[1.375rem] font-bold tracking-[-0.01em]">
              Up next
            </h2>
            <Link to={ROUTES.events} className="inline-flex items-center gap-1.5 text-sm font-semibold no-underline">
              See all events
              <ArrowRight aria-hidden="true" className="size-3.5" />
            </Link>
          </div>
          {isPending && <EventGridSkeleton count={FEATURED_COUNT} />}
          {isError && !data && (
            <StatePanel
              tone="error"
              icon="alert"
              title="We couldn’t load events"
              message="Check your connection and try again."
              action={
                <Button type="button" size="small" onClick={() => void refetch()}>
                  Try again
                </Button>
              }
            />
          )}
          {data && events.length === 0 && (
            <StatePanel icon="calendar" title="No upcoming events" message="New events will show up here once they’re announced." />
          )}
          {events.length > 0 && <EventGrid events={events.slice(0, FEATURED_COUNT)} label="Featured events" />}
        </section>
        <HowItWorks />
        <FaqAccordion />
      </div>
    </main>
  )
}
