import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cardFor, findEventsPage, rockNight, signInAs, soldOutShow, visit } from '../test/app'
import { installFakeEventsApi, type ApiEvent } from '../test/fakeEventsApi'

const SEARCH = '/api/events/search'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

function titlesInGrid(): string[] {
  const list = screen.getByRole('list', { name: /^events$/i })
  return within(list)
    .getAllByRole('listitem')
    .map((item) => within(item).getByRole('heading').textContent ?? '')
}

/** Query parameters of the last search request, as a plain object. */
function lastSearch(api: ReturnType<typeof installFakeEventsApi>): Record<string, string> {
  const requests = api.requests('GET', SEARCH)
  return Object.fromEntries(requests[requests.length - 1].params)
}

const urlParams = () => Object.fromEntries(new URLSearchParams(window.location.search))

/** Fifteen events, one a day from 1 July 2030, priced 100, 200, … 1500. */
const MANY: ApiEvent[] = Array.from({ length: 15 }, (_, index) => ({
  ...rockNight,
  id: `evt-${index + 1}`,
  code: `EVT-${index + 1}`,
  name: `Event ${String(index + 1).padStart(2, '0')}`,
  startsAt: new Date(2030, 6, index + 1, 19, 0).toISOString(),
  price: (index + 1) * 100,
  category: index % 2 === 0 ? 'Concert' : 'Theatre',
}))

async function openSearch(events: ApiEvent[] = MANY, path = '/events') {
  const api = installFakeEventsApi(events)
  const token = signInAs('user')
  const user = userEvent.setup()
  visit(path)
  await findEventsPage()
  return { api, token, user }
}

async function chooseOption(user: ReturnType<typeof userEvent.setup>, name: RegExp, option: string) {
  await user.click(screen.getByRole('combobox', { name }))
  await user.click(await screen.findByRole('option', { name: option }))
}

describe('Search events page: results and pagination', () => {
  it('asks the server for the first page only, sending the bearer token', async () => {
    const { api, token } = await openSearch()

    await cardFor('Event 01')
    expect(titlesInGrid()).toHaveLength(12)
    expect(lastSearch(api)).toMatchObject({ page: '1', limit: '12' })
    expect(api.requests('GET', SEARCH)[0].headers.get('Authorization')).toBe(`Bearer ${token}`)
    expect(api.requests('GET', '/api/events')).toHaveLength(0)
    expect(screen.getByText(/^15 events$/i)).toHaveAttribute('aria-live', 'polite')
  })

  it('moves to the next page with the paginator and keeps the page in the URL', async () => {
    const { api, user } = await openSearch()
    await cardFor('Event 01')

    await user.click(screen.getByRole('button', { name: /next page/i }))

    await waitFor(() => expect(titlesInGrid()).toEqual(['Event 13', 'Event 14', 'Event 15']))
    expect(lastSearch(api)).toMatchObject({ page: '2', limit: '12' })
    expect(urlParams().page).toBe('2')
  })

  it('opens the page given in the URL', async () => {
    const { api } = await openSearch(MANY, '/events?page=2')

    await cardFor('Event 13')
    expect(lastSearch(api)).toMatchObject({ page: '2' })
  })

  it('serves a page it has already loaded from the cache instead of asking again', async () => {
    const { api, user } = await openSearch()
    await cardFor('Event 01')

    await user.click(screen.getByRole('button', { name: /next page/i }))
    await cardFor('Event 13')
    await user.click(screen.getByRole('button', { name: /previous page/i }))
    await cardFor('Event 01')

    const pageOneRequests = api.requests('GET', SEARCH).filter((request) => request.params.get('page') === '1')
    expect(pageOneRequests).toHaveLength(1)
  })

  it('changes how many events a page shows', async () => {
    const { api, user } = await openSearch()
    await cardFor('Event 01')

    await chooseOption(user, /events per page/i, '24')

    await waitFor(() => expect(titlesInGrid()).toHaveLength(15))
    expect(lastSearch(api)).toMatchObject({ page: '1', limit: '24' })
    expect(urlParams().per).toBe('24')
  })

  it('hides the paginator when everything fits on one page', async () => {
    await openSearch([rockNight, soldOutShow])
    await cardFor('Rock Night')

    expect(screen.queryByRole('button', { name: /next page/i })).not.toBeInTheDocument()
  })

  it('shows an empty state with a Clear filters button', async () => {
    const { user } = await openSearch(MANY, '/events?q=nothing-matches')

    expect(await screen.findByRole('heading', { name: /no events match/i })).toBeInTheDocument()
    const clearButtons = screen.getAllByRole('button', { name: /clear filters/i })
    await user.click(clearButtons[clearButtons.length - 1])

    await cardFor('Event 01')
    expect(urlParams()).toEqual({})
  })

  it('shows the error, not the previous results, when a later search fails', async () => {
    const { api, user } = await openSearch()
    await cardFor('Event 01')
    api.respondOnce('GET', 500, { error: 'Internal server error' }, SEARCH)

    await chooseOption(user, /^category$/i, 'Theatre')
    await user.click(screen.getByRole('button', { name: /^search$/i }))

    const alert = await screen.findByRole('alert')
    expect(within(alert).getByRole('heading', { name: /couldn.t load events/i })).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: /^events$/i })).not.toBeInTheDocument()

    await user.click(within(alert).getByRole('button', { name: /try again/i }))
    await cardFor('Event 02')
    expect(titlesInGrid()).not.toContain('Event 01')
  })

  it('moves a page number past the last page back to the last page', async () => {
    const { api } = await openSearch(MANY, '/events?page=5')

    await cardFor('Event 13')
    expect(urlParams().page).toBe('2')
    expect(lastSearch(api)).toMatchObject({ page: '2' })
    expect(screen.queryByRole('heading', { name: /no events match/i })).not.toBeInTheDocument()
  })

  it('goes back to page 1 when a page past the end leaves a single page', async () => {
    await openSearch([rockNight, soldOutShow], '/events?page=3')

    await cardFor('Rock Night')
    expect(urlParams().page).toBeUndefined()
  })

  it('shows an error with a Try again button that asks again', async () => {
    const api = installFakeEventsApi(MANY)
    api.respondOnce('GET', 500, { error: 'Internal server error' }, SEARCH)
    signInAs('user')
    const user = userEvent.setup()
    visit('/events')

    const alert = await screen.findByRole('alert')
    expect(within(alert).getByRole('heading', { name: /couldn.t load events/i })).toBeInTheDocument()
    await user.click(within(alert).getByRole('button', { name: /try again/i }))

    await cardFor('Event 01')
  })
})

describe('Search events page: one set of filters', () => {
  it('has a single search box on the page, including the header', async () => {
    await openSearch()

    expect(screen.getAllByRole('searchbox')).toHaveLength(1)
  })

  it('searches by name or venue on the server and starts again at page 1', async () => {
    const { api, user } = await openSearch(MANY, '/events?page=2')
    await cardFor('Event 13')

    await user.type(screen.getByRole('searchbox', { name: /search events/i }), 'event 1{Enter}')

    await waitFor(() => expect(lastSearch(api)).toMatchObject({ q: 'event 1', page: '1' }))
    expect(urlParams()).toMatchObject({ q: 'event 1' })
    expect(urlParams().page).toBeUndefined()
  })

  it.each([
    { label: /^category$/i, option: 'Theatre', sent: { category: 'Theatre' }, url: { category: 'Theatre' } },
    { label: /^price$/i, option: 'Free', sent: { maxPrice: '0' }, url: { price: 'free' } },
    { label: /^price$/i, option: '₹500 – ₹1,000', sent: { minPrice: '500', maxPrice: '1000' }, url: { price: '500-1000' } },
  ])('sends $option as a server filter when Search is clicked and keeps it in the URL', async ({ label, option, sent, url }) => {
    const { api, user } = await openSearch()
    await cardFor('Event 01')
    const initialCount = api.requests('GET', SEARCH).length

    await chooseOption(user, label, option)
    expect(api.requests('GET', SEARCH)).toHaveLength(initialCount)

    await user.click(screen.getByRole('button', { name: /^search$/i }))
    await waitFor(() => expect(lastSearch(api)).toMatchObject({ ...sent, page: '1' }))
    expect(urlParams()).toMatchObject(url)
  })

  it('sends Sort by as a server filter immediately and keeps it in the URL', async () => {
    const { api, user } = await openSearch()
    await cardFor('Event 01')

    await chooseOption(user, /^sort by$/i, 'Price: high to low')

    await waitFor(() => expect(lastSearch(api)).toMatchObject({ sort: 'price-desc', page: '1' }))
    expect(urlParams()).toMatchObject({ sort: 'price-desc' })
  })

  it('restores every filter from the URL and sends it to the server', async () => {
    const { api } = await openSearch(MANY, '/events?q=event&category=Concert&price=under-500&sort=price-asc&page=1&per=24')

    await cardFor('Event 01')
    expect(lastSearch(api)).toMatchObject({ q: 'event', category: 'Concert', maxPrice: '499.99', sort: 'price-asc', page: '1', limit: '24' })
    expect(titlesInGrid()).toEqual(['Event 01', 'Event 03'])
  })

  it('takes old /dashboard links to the search page with their filters', async () => {
    installFakeEventsApi(MANY)
    signInAs('user')
    visit('/dashboard?q=event')

    await findEventsPage()
    expect(window.location.pathname).toBe('/events')
    expect(urlParams()).toMatchObject({ q: 'event' })
  })

  it('offers categories from the server, not just the current page', async () => {
    const { user } = await openSearch(MANY, '/events?per=12&q=event 0')
    await cardFor('Event 01')

    await user.click(screen.getByRole('combobox', { name: /^category$/i }))

    for (const category of ['All categories', 'Concert', 'Theatre']) {
      expect(await screen.findByRole('option', { name: category })).toBeInTheDocument()
    }
  })
})

describe('Search events page: date range', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2030, 5, 12, 10, 0))
  })

  it('sends a range from the URL as local start and end of day, and shows it in the picker', async () => {
    const { api } = await openSearch(MANY, '/events?from=2030-07-02&to=2030-07-03')

    await cardFor('Event 02')
    expect(lastSearch(api)).toMatchObject({
      from: new Date(2030, 6, 2).toISOString(),
      to: new Date(2030, 6, 3, 23, 59, 59, 999).toISOString(),
    })
    expect(titlesInGrid()).toEqual(['Event 02', 'Event 03'])
    expect(screen.getByRole('combobox', { name: /^dates$/i })).toHaveValue('02/07/2030 - 03/07/2030')
  })

  it('closes the calendar by itself once the second date is picked', async () => {
    const { api, user } = await openSearch()
    await cardFor('Event 01')

    await user.click(screen.getByRole('combobox', { name: /^dates$/i }))
    const calendar = await screen.findByRole('grid')
    await user.click(within(calendar).getByText('15'))
    await user.click(within(calendar).getByText('17'))

    await waitFor(() => expect(screen.queryByRole('grid')).not.toBeInTheDocument())
    await user.click(screen.getByRole('button', { name: /^search$/i }))
    await waitFor(() => expect(urlParams()).toMatchObject({ from: '2030-06-15', to: '2030-06-17' }))
    expect(lastSearch(api)).toMatchObject({ from: new Date(2030, 5, 15).toISOString(), page: '1' })
  })

  it('clears the range with its clear button', async () => {
    const { user } = await openSearch(MANY, '/events?from=2030-07-02&to=2030-07-03')
    await cardFor('Event 02')

    await user.click(screen.getByRole('button', { name: /clear dates/i }))
    await user.click(screen.getByRole('button', { name: /^search$/i }))

    await waitFor(() => expect(titlesInGrid()).toHaveLength(12))
    expect(urlParams().from).toBeUndefined()
  })
})

describe('Search events page: cards and layout', () => {
  it('opens the event page when any part of a card is clicked', async () => {
    const { user } = await openSearch([rockNight])
    const card = await cardFor('Rock Night')

    await user.click(within(card).getByText(/city arena/i))

    expect(await screen.findByRole('heading', { level: 1, name: 'Rock Night' })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/events/evt-rock')
  })

  it('keeps the Book button for booking instead of navigating', async () => {
    const { user } = await openSearch([rockNight])
    const card = await cardFor('Rock Night')

    await user.click(within(card).getByRole('button', { name: /book rock night/i }))

    expect(await screen.findByRole('dialog', { name: /book tickets/i })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/events')
  })

  it.each([
    { view: 'List view', layout: 'list' },
    { view: 'Compact grid', layout: 'compact' },
    { view: 'Grid view', layout: 'grid' },
  ])('switches to $view and remembers it in the URL', async ({ view, layout }) => {
    const { api, user } = await openSearch(MANY, layout === 'grid' ? '/events?view=list' : '/events')
    await cardFor('Event 01')

    await user.click(within(screen.getByRole('group', { name: /layout/i })).getByRole('button', { name: view }))

    expect(screen.getByRole('list', { name: /^events$/i })).toHaveAttribute('data-layout', layout)
    expect(within(screen.getByRole('group', { name: /layout/i })).getByRole('button', { name: view })).toHaveAttribute('aria-pressed', 'true')
    expect(urlParams().view).toBe(layout === 'grid' ? undefined : layout)
    expect(api.requests('GET', SEARCH)).toHaveLength(1)
  })
})
