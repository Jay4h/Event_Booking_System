import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { installFakeEventsApi, type ApiBooking, type ApiEvent } from '../test/fakeEventsApi'
import { fakeJwt } from '../test/fakeJwt'

const SESSION_STORAGE_KEY = 'eventBooking.session'
const BOOK_PATH = '/api/events/evt-rock/book'

const rockNight: ApiEvent = {
  id: 'evt-rock',
  code: 'ROCK-2030-01',
  name: 'Rock Night',
  venue: 'City Arena',
  category: 'Concert',
  startsAt: '2030-06-15T19:30:00.000Z',
  price: 499,
  seatsAvailable: 200,
}

const soldOutShow: ApiEvent = {
  id: 'evt-sold',
  code: 'SOLD-2030-09',
  name: 'Sold Out Show',
  venue: 'Tiny Club',
  category: 'Concert',
  startsAt: '2030-08-01T21:00:00.000Z',
  price: 300,
  seatsAvailable: 0,
}

function signInAs(role: 'user' | 'admin' = 'user'): string {
  const token = fakeJwt(60 * 60, role)
  const user = { id: '64b7f0c2a1b2c3d4e5f60718', name: role === 'admin' ? 'Ada Admin' : 'Asha Patel', email: `${role}@example.com`, role }
  localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({ token, user }))
  return token
}

function visit(path: string) {
  window.history.pushState(null, '', path)
  render(<App />)
}

/** The list item that contains the heading with this exact name. */
async function itemFor(name: string): Promise<HTMLElement> {
  const heading = await screen.findByRole('heading', { name })
  return heading.closest('li') as HTMLElement
}

async function openDashboard(events: ApiEvent[] = [rockNight]) {
  const api = installFakeEventsApi(events)
  const token = signInAs()
  const user = userEvent.setup()
  visit('/dashboard')
  const card = await itemFor('Rock Night')
  return { api, token, user, card }
}

async function chooseTickets(user: ReturnType<typeof userEvent.setup>, card: HTMLElement, count: string) {
  const input = within(card).getByLabelText(/tickets/i)
  await user.clear(input)
  if (count !== '') await user.type(input, count)
}

function booking(overrides: Partial<ApiBooking> & Pick<ApiBooking, 'id'>): ApiBooking {
  return {
    userId: '64b7f0c2a1b2c3d4e5f60718',
    tickets: 2,
    unitPrice: 499,
    totalPrice: 998,
    status: 'confirmed',
    bookedAt: '2029-02-01T10:00:00.000Z',
    cancelledAt: null,
    event: { id: 'evt-rock', code: 'ROCK-2030-01', name: 'Rock Night', venue: 'City Arena', category: 'Concert', startsAt: '2030-06-15T19:30:00.000Z' },
    ...overrides,
  }
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('Booking tickets from the dashboard', () => {
  it('books tickets with exactly one POST and updates the seats left', async () => {
    const { api, token, user, card } = await openDashboard()

    await chooseTickets(user, card, '2')
    await user.click(within(card).getByRole('button', { name: /book/i }))

    expect(await within(card).findByRole('status')).toHaveTextContent(/booked 2 tickets/i)
    expect(within(card).getByText(/^198 seats left$/i)).toBeInTheDocument()
    const posts = api.requests('POST', BOOK_PATH)
    expect(posts).toHaveLength(1)
    expect(posts[0].headers.get('Authorization')).toBe(`Bearer ${token}`)
    expect(posts[0].body).toEqual({ tickets: 2 })
  })

  it('starts at one ticket', async () => {
    const { card } = await openDashboard()

    expect(within(card).getByLabelText(/tickets/i)).toHaveValue(1)
  })

  it('sends only one POST when Book is double-clicked while pending', async () => {
    const { api, user, card } = await openDashboard()
    const held = api.holdNext('POST', BOOK_PATH)

    await user.dblClick(within(card).getByRole('button', { name: /book/i }))

    await waitFor(() => expect(api.requests('POST', BOOK_PATH)).toHaveLength(1))
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(api.requests('POST', BOOK_PATH)).toHaveLength(1)

    held.release()
    expect(await within(card).findByRole('status')).toHaveTextContent(/booked 1 ticket/i)
  })

  it.each([
    { case: 'zero tickets', count: '0' },
    { case: 'a fractional count', count: '1.5' },
    { case: 'more tickets than seats left', count: '201' },
    { case: 'an empty count', count: '' },
  ])('sends no request and flags the field for $case', async ({ count }) => {
    const { api, user, card } = await openDashboard()

    await chooseTickets(user, card, count)
    await user.click(within(card).getByRole('button', { name: /book/i }))

    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(api.requests('POST', BOOK_PATH)).toHaveLength(0)
    const input = within(card).getByLabelText(/tickets/i)
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveAccessibleDescription(/.+/)
    expect(within(card).getByText(/^200 seats left$/i)).toBeInTheDocument()
  })

  it('shows the server error and keeps the seats unchanged when booking fails', async () => {
    const { api, user, card } = await openDashboard()
    api.respondOnce('POST', 409, { error: 'Only 1 seats left' }, BOOK_PATH)

    await chooseTickets(user, card, '2')
    await user.click(within(card).getByRole('button', { name: /book/i }))

    expect(await within(card).findByRole('alert')).toHaveTextContent(/only 1 seats left/i)
    expect(within(card).getByText(/^200 seats left$/i)).toBeInTheDocument()
  })

  it('lets the user retry after a failed booking', async () => {
    const { api, user, card } = await openDashboard()
    api.respondOnce('POST', 500, { error: 'Internal server error' }, BOOK_PATH)

    await user.click(within(card).getByRole('button', { name: /book/i }))
    await within(card).findByRole('alert')
    await user.click(within(card).getByRole('button', { name: /book/i }))

    expect(await within(card).findByRole('status')).toHaveTextContent(/booked 1 ticket/i)
    expect(api.requests('POST', BOOK_PATH)).toHaveLength(2)
  })

  it('shows a sold-out event as sold out with no way to book it', async () => {
    await openDashboard([rockNight, soldOutShow])

    const soldOutCard = await itemFor('Sold Out Show')
    expect(within(soldOutCard).getByText(/^sold out$/i)).toBeInTheDocument()
    expect(within(soldOutCard).queryByRole('button', { name: /book/i })).not.toBeInTheDocument()
    expect(within(soldOutCard).queryByLabelText(/tickets/i)).not.toBeInTheDocument()
  })
})

describe('My bookings page', () => {
  const myBookings: ApiBooking[] = [
    booking({
      id: 'booking-2',
      tickets: 1,
      unitPrice: 899,
      totalPrice: 899,
      bookedAt: '2029-02-02T10:00:00.000Z',
      event: { id: 'evt-jazz', code: 'JAZZ-2030-02', name: 'Jazz Evening', venue: 'Blue Note Hall', category: 'Concert', startsAt: '2030-07-01T20:00:00.000Z' },
    }),
    booking({ id: 'booking-1' }),
  ]

  it("is reachable from the dashboard and lists the user's bookings in the order the API returns", async () => {
    const api = installFakeEventsApi([rockNight], myBookings)
    const token = signInAs()
    const user = userEvent.setup()

    visit('/dashboard')
    await user.click(await screen.findByRole('link', { name: /my bookings/i }))

    const list = await screen.findByRole('list', { name: /my bookings/i })
    const items = within(list).getAllByRole('listitem')
    expect(items.map((item) => within(item).getByRole('heading').textContent)).toEqual(['Jazz Evening', 'Rock Night'])
    expect(within(items[1]).getByText(/2 tickets/i)).toBeInTheDocument()
    expect(within(items[1]).getByText(/998/)).toBeInTheDocument()
    expect(within(items[1]).getByText(/^confirmed$/i)).toBeInTheDocument()
    expect(window.location.pathname).toBe('/bookings')
    expect(api.requests('GET', '/api/bookings/me')[0].headers.get('Authorization')).toBe(`Bearer ${token}`)
  })

  it('shows a friendly message when the user has no bookings', async () => {
    installFakeEventsApi([rockNight], [])
    signInAs()

    visit('/bookings')

    expect(await screen.findByText(/no bookings yet/i)).toBeInTheDocument()
  })

  it('shows a booking made on the dashboard', async () => {
    const { user, card } = await openDashboard()

    await chooseTickets(user, card, '3')
    await user.click(within(card).getByRole('button', { name: /book/i }))
    await within(card).findByRole('status')
    await user.click(screen.getByRole('link', { name: /my bookings/i }))

    const list = await screen.findByRole('list', { name: /my bookings/i })
    expect(within(list).getByRole('heading', { name: 'Rock Night' })).toBeInTheDocument()
    expect(within(list).getByText(/3 tickets/i)).toBeInTheDocument()
  })

  it('redirects a signed-out visitor to login', async () => {
    installFakeEventsApi([rockNight])

    visit('/bookings')

    expect(await screen.findByRole('heading', { name: /log in/i })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/login')
  })
})

describe('Cancelling a booking', () => {
  async function openMyBookings(bookings: ApiBooking[]) {
    const api = installFakeEventsApi([rockNight], bookings)
    const token = signInAs()
    const user = userEvent.setup()
    visit('/bookings')
    await screen.findByRole('list', { name: /my bookings/i })
    return { api, token, user }
  }

  it('cancels a confirmed booking with exactly one POST after confirming, and shows it as cancelled', async () => {
    const { api, token, user } = await openMyBookings([booking({ id: 'booking-1' })])
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const item = await itemFor('Rock Night')

    await user.click(within(item).getByRole('button', { name: /cancel booking/i }))

    expect(await within(item).findByText(/^cancelled$/i)).toBeInTheDocument()
    expect(within(item).queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument()
    const posts = api.requests('POST', '/api/bookings/booking-1/cancel')
    expect(posts).toHaveLength(1)
    expect(posts[0].headers.get('Authorization')).toBe(`Bearer ${token}`)
  })

  it('sends no request when the user changes their mind', async () => {
    const { api, user } = await openMyBookings([booking({ id: 'booking-1' })])
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    const item = await itemFor('Rock Night')

    await user.click(within(item).getByRole('button', { name: /cancel booking/i }))

    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(api.requests('POST')).toHaveLength(0)
    expect(within(item).getByText(/^confirmed$/i)).toBeInTheDocument()
  })

  it('sends only one POST when Cancel booking is double-clicked while pending', async () => {
    const { api, user } = await openMyBookings([booking({ id: 'booking-1' })])
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    const held = api.holdNext('POST', '/api/bookings/booking-1/cancel')
    const item = await itemFor('Rock Night')

    await user.dblClick(within(item).getByRole('button', { name: /cancel booking/i }))

    await waitFor(() => expect(api.requests('POST')).toHaveLength(1))
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(api.requests('POST')).toHaveLength(1)

    held.release()
    expect(await within(item).findByText(/^cancelled$/i)).toBeInTheDocument()
  })

  it('shows the server error and keeps the booking confirmed when cancelling fails', async () => {
    const { api, user } = await openMyBookings([booking({ id: 'booking-1' })])
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    api.respondOnce('POST', 400, { error: 'This event has already started, so the booking can no longer be cancelled' })
    const item = await itemFor('Rock Night')

    await user.click(within(item).getByRole('button', { name: /cancel booking/i }))

    expect(await within(item).findByRole('alert')).toHaveTextContent(/already started/i)
    expect(within(item).getByText(/^confirmed$/i)).toBeInTheDocument()
  })

  it('offers no cancel option for a booking that is already cancelled', async () => {
    await openMyBookings([booking({ id: 'booking-1', status: 'cancelled', cancelledAt: '2029-02-03T10:00:00.000Z' })])

    const item = await itemFor('Rock Night')
    expect(within(item).getByText(/^cancelled$/i)).toBeInTheDocument()
    expect(within(item).queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument()
  })

  it('offers no cancel option once the event has started', async () => {
    const started = booking({
      id: 'booking-1',
      event: { id: 'evt-old', code: 'OLD-2020', name: 'Old Gig', venue: 'City Arena', category: 'Concert', startsAt: '2020-01-01T20:00:00.000Z' },
    })
    await openMyBookings([started])

    const item = await itemFor('Old Gig')
    expect(within(item).queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument()
  })
})

describe('Adding seats as an admin', () => {
  async function openManagePage() {
    const api = installFakeEventsApi([rockNight])
    const token = signInAs('admin')
    const user = userEvent.setup()
    visit('/admin/events')
    await screen.findByRole('heading', { name: /manage events/i })
    const item = await itemFor('Rock Night')
    return { api, token, user, item }
  }

  it('adds seats with exactly one POST and shows the new seat count', async () => {
    const { api, token, user, item } = await openManagePage()

    await user.type(within(item).getByLabelText(/seats to add/i), '50')
    await user.click(within(item).getByRole('button', { name: /add seats/i }))

    expect(await within(item).findByText(/^250 seats left$/i)).toBeInTheDocument()
    const posts = api.requests('POST', '/api/events/evt-rock/add-seats')
    expect(posts).toHaveLength(1)
    expect(posts[0].headers.get('Authorization')).toBe(`Bearer ${token}`)
    expect(posts[0].body).toEqual({ seats: 50 })
  })

  it.each([
    { case: 'zero', value: '0' },
    { case: 'a fraction', value: '2.5' },
    { case: 'nothing entered', value: '' },
  ])('sends no request and flags the field for $case', async ({ value }) => {
    const { api, user, item } = await openManagePage()

    if (value) await user.type(within(item).getByLabelText(/seats to add/i), value)
    await user.click(within(item).getByRole('button', { name: /add seats/i }))

    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(api.requests('POST', '/api/events/evt-rock/add-seats')).toHaveLength(0)
    expect(within(item).getByLabelText(/seats to add/i)).toHaveAttribute('aria-invalid', 'true')
  })

  it('is never offered to a regular user', async () => {
    installFakeEventsApi([rockNight])
    signInAs('user')

    visit('/dashboard')

    const card = await itemFor('Rock Night')
    expect(within(card).queryByLabelText(/seats to add/i)).not.toBeInTheDocument()
    expect(within(card).queryByRole('button', { name: /add seats/i })).not.toBeInTheDocument()
  })
})
