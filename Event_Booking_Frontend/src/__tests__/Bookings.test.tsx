import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cardFor, findDialog, findEventsPage, queryDialogs, rockNight, signInAs, soldOutShow, visit, wait, type User, findToast } from '../test/app'
import { installFakeEventsApi, type ApiBooking, type ApiEvent } from '../test/fakeEventsApi'

const BOOK_PATH = '/api/events/evt-rock/book'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

async function openEventsPage(events: ApiEvent[] = [rockNight]) {
  const api = installFakeEventsApi(events)
  const token = signInAs()
  const user = userEvent.setup()
  visit('/events')
  const card = await cardFor('Rock Night')
  return { api, token, user, card }
}

/** Opens the quick-book dialog from an event card's Book button. */
async function openQuickBook(user: User, card: HTMLElement) {
  await user.click(within(card).getByRole('button', { name: /book/i }))
  return findDialog(/book tickets/i)
}

async function setTickets(user: User, scope: HTMLElement, count: string) {
  const input = within(scope).getByLabelText(/^tickets$/i)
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

describe('Quick-book dialog from an event card', () => {
  it('books with exactly one POST, confirms with a toast, and updates seats from the response', async () => {
    const { api, token, user, card } = await openEventsPage()
    const dialog = await openQuickBook(user, card)

    await setTickets(user, dialog, '2')
    expect(within(dialog).getByTestId('booking-total')).toHaveTextContent('₹998')
    await user.click(within(dialog).getByRole('button', { name: /book now/i }))

    expect(await findToast()).toHaveTextContent(/2 tickets booked for rock night/i)
    expect(within(await findToast()).getByRole('button', { name: /view booking/i })).toBeInTheDocument()
    expect(queryDialogs()).toHaveLength(0)
    expect(within(card).getByText(/^198 seats left$/i)).toBeInTheDocument()
    const posts = api.requests('POST', BOOK_PATH)
    expect(posts).toHaveLength(1)
    expect(posts[0].headers.get('Authorization')).toBe(`Bearer ${token}`)
    expect(posts[0].body).toEqual({ tickets: 2 })
  })

  it('starts at one ticket and steps with the − and + buttons, within the seats available', async () => {
    const { user, card } = await openEventsPage([{ ...rockNight, seatsAvailable: 2 }])
    const dialog = await openQuickBook(user, card)
    const input = within(dialog).getByLabelText(/^tickets$/i)
    const remove = within(dialog).getByRole('button', { name: /remove one ticket/i })
    const add = within(dialog).getByRole('button', { name: /add one ticket/i })

    expect(input).toHaveValue(1)
    expect(remove).toBeDisabled()
    await user.click(add)
    expect(input).toHaveValue(2)
    expect(add).toBeDisabled()
    await user.click(remove)
    expect(input).toHaveValue(1)
  })

  it('does not show success before the API confirms', async () => {
    const { api, user, card } = await openEventsPage()
    const held = api.holdNext('POST', BOOK_PATH)
    const dialog = await openQuickBook(user, card)

    await user.click(within(dialog).getByRole('button', { name: /book now/i }))

    expect(await within(dialog).findByRole('button', { name: /booking/i })).toHaveAttribute('aria-busy', 'true')
    expect(document.querySelector('[data-scope="toast"][data-part="root"]')).toBeNull()
    expect(within(card).getByText(/^200 seats left$/i)).toBeInTheDocument()

    held.release()
    expect(await findToast()).toHaveTextContent(/1 ticket booked/i)
  })

  it('sends only one POST when Book now is double-clicked while pending', async () => {
    const { api, user, card } = await openEventsPage()
    const held = api.holdNext('POST', BOOK_PATH)
    const dialog = await openQuickBook(user, card)

    await user.dblClick(within(dialog).getByRole('button', { name: /book now/i }))

    await waitFor(() => expect(api.requests('POST', BOOK_PATH)).toHaveLength(1))
    await wait()
    expect(api.requests('POST', BOOK_PATH)).toHaveLength(1)

    held.release()
    expect(await findToast()).toHaveTextContent(/1 ticket booked/i)
  })

  it.each([
    { case: 'zero tickets', count: '0' },
    { case: 'a fractional count', count: '1.5' },
    { case: 'more tickets than seats left', count: '201' },
    { case: 'an empty count', count: '' },
  ])('sends no request and flags the field for $case', async ({ count }) => {
    const { api, user, card } = await openEventsPage()
    const dialog = await openQuickBook(user, card)

    await setTickets(user, dialog, count)
    await user.click(within(dialog).getByRole('button', { name: /book now/i }))

    await wait()
    expect(api.requests('POST', BOOK_PATH)).toHaveLength(0)
    const input = within(dialog).getByLabelText(/^tickets$/i)
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveAccessibleDescription(/.+/)
  })

  it('shows the server error in the dialog, keeps the seats unchanged, and lets the user try again', async () => {
    const { api, user, card } = await openEventsPage()
    api.respondOnce('POST', 409, { error: 'Only 1 seats left' }, BOOK_PATH)
    const dialog = await openQuickBook(user, card)

    await setTickets(user, dialog, '2')
    await user.click(within(dialog).getByRole('button', { name: /book now/i }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/only 1 seats left/i)
    expect(within(card).getByText(/^200 seats left$/i)).toBeInTheDocument()

    await setTickets(user, dialog, '1')
    await user.click(within(dialog).getByRole('button', { name: /try again|book now/i }))

    expect(await findToast()).toHaveTextContent(/1 ticket booked/i)
    expect(api.requests('POST', BOOK_PATH)).toHaveLength(2)
  })

  it('offers no way to book a sold-out event', async () => {
    await openEventsPage([rockNight, soldOutShow])

    const card = await cardFor('Sold Out Show')
    expect(within(card).queryByRole('button', { name: /^book/i })).not.toBeInTheDocument()
    expect(within(card).getByRole('button', { name: /sold out/i })).toBeDisabled()
  })
})

describe('Event details page', () => {
  it('opens from the card title and shows the event details with a booking panel', async () => {
    const { user, card } = await openEventsPage()

    await user.click(within(card).getByRole('link', { name: 'Rock Night' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Rock Night' })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/events/evt-rock')
    expect(screen.getByText('ROCK-2030-01')).toBeInTheDocument()
    expect(screen.getByText('City Arena')).toBeInTheDocument()
    const panel = screen.getByRole('complementary', { name: /book tickets/i })
    expect(within(panel).getByText(/200 seats available/i)).toBeInTheDocument()
  })

  it('books from the side panel with exactly one POST', async () => {
    const api = installFakeEventsApi([rockNight])
    signInAs()
    const user = userEvent.setup()
    visit('/events/evt-rock')
    const panel = await screen.findByRole('complementary', { name: /book tickets/i })

    await setTickets(user, panel, '3')
    await user.click(within(panel).getByRole('button', { name: /book now/i }))

    expect(await findToast()).toHaveTextContent(/3 tickets booked/i)
    expect(within(panel).getByText(/197 seats available/i)).toBeInTheDocument()
    expect(api.requests('POST', BOOK_PATH)).toHaveLength(1)
  })

  it('shows a disabled Sold out action for a sold-out event', async () => {
    installFakeEventsApi([soldOutShow])
    signInAs()
    visit('/events/evt-sold')

    const panel = await screen.findByRole('complementary', { name: /book tickets/i })
    expect(within(panel).getByRole('button', { name: /sold out/i })).toBeDisabled()
    expect(within(panel).queryByRole('button', { name: /book now/i })).not.toBeInTheDocument()
  })

  it('explains when the event is not available any more', async () => {
    installFakeEventsApi([rockNight])
    signInAs()

    visit('/events/does-not-exist')

    expect(await screen.findByRole('heading', { name: /event not found/i })).toBeInTheDocument()
    expect(within(screen.getByRole('main')).getByRole('link', { name: /search events/i })).toHaveAttribute('href', '/events')
  })
})

describe('My bookings page', () => {
  async function openMyBookings(bookings: ApiBooking[]) {
    const api = installFakeEventsApi([rockNight], bookings)
    const token = signInAs()
    const user = userEvent.setup()
    visit('/bookings')
    await screen.findByRole('heading', { level: 1, name: /my bookings/i })
    return { api, token, user }
  }

  /** The list item in the visible tab whose heading is exactly `name`. */
  async function bookingRow(name: string): Promise<HTMLElement> {
    const heading = await screen.findByRole('heading', { level: 2, name })
    return heading.closest('li') as HTMLElement
  }

  it('lists upcoming bookings with status, tickets and total, fetched with the bearer token', async () => {
    const { api, token } = await openMyBookings([booking({ id: 'booking-1' })])

    const row = await bookingRow('Rock Night')
    expect(within(row).getByText(/^confirmed$/i)).toBeInTheDocument()
    expect(within(row).getByText(/2 tickets/i)).toBeInTheDocument()
    expect(within(row).getByText('₹998')).toBeInTheDocument()
    expect(api.requests('GET', '/api/bookings/me')[0].headers.get('Authorization')).toBe(`Bearer ${token}`)
  })

  it('splits bookings into Upcoming and Past tabs', async () => {
    const past = booking({
      id: 'booking-old',
      event: { id: 'evt-old', code: 'OLD-2020', name: 'Old Gig', venue: 'City Arena', category: 'Concert', startsAt: '2020-01-01T20:00:00.000Z' },
    })
    const { user } = await openMyBookings([booking({ id: 'booking-1' }), past])

    expect(screen.getByRole('tab', { name: /upcoming \(1\)/i })).toHaveAttribute('aria-selected', 'true')
    expect(await bookingRow('Rock Night')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Old Gig' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: /past \(1\)/i }))

    const oldRow = await bookingRow('Old Gig')
    expect(within(oldRow).queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument()
    expect(within(oldRow).getByText(/can.t be cancelled/i)).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Rock Night' })).not.toBeInTheDocument()
  })

  it('shows an empty state with a way to explore events', async () => {
    await openMyBookings([])

    expect(await screen.findByRole('heading', { name: /no upcoming bookings/i })).toBeInTheDocument()
    expect(within(screen.getByRole('main')).getByRole('link', { name: /explore events/i })).toHaveAttribute('href', '/events')
  })

  it('shows a booking made from the events page', async () => {
    const { user, card } = await openEventsPage()
    const dialog = await openQuickBook(user, card)
    await setTickets(user, dialog, '3')
    await user.click(within(dialog).getByRole('button', { name: /book now/i }))
    await findToast()

    await user.click(within(await findToast()).getByRole('button', { name: /view booking/i }))

    const row = await bookingRow('Rock Night')
    expect(within(row).getByText(/3 tickets/i)).toBeInTheDocument()
  })

  it('shows the freed seats on the search page after a booking is cancelled', async () => {
    const { user, card } = await openEventsPage()
    const dialog = await openQuickBook(user, card)
    await setTickets(user, dialog, '3')
    await user.click(within(dialog).getByRole('button', { name: /book now/i }))
    expect(await within(card).findByText(/^197 seats left$/i)).toBeInTheDocument()

    await user.click(within(await findToast()).getByRole('button', { name: /view booking/i }))
    const row = await bookingRow('Rock Night')
    await user.click(within(row).getByRole('button', { name: /cancel booking/i }))
    await user.click(within(await findDialog(/cancel this booking/i)).getByRole('button', { name: /^cancel booking$/i }))
    await within(row).findByText(/^cancelled$/i)

    await user.click(within(screen.getByRole('navigation', { name: /^main$/i })).getByRole('link', { name: /^search events$/i }))
    expect(await within(await cardFor('Rock Night')).findByText(/^200 seats left$/i)).toBeInTheDocument()
  })

  it('redirects a signed-out visitor to login', async () => {
    installFakeEventsApi([rockNight])

    visit('/bookings')

    expect(await screen.findByRole('heading', { name: /log in/i })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/login')
  })

  describe('cancelling', () => {
    async function openCancelDialog(user: User) {
      const row = await bookingRow('Rock Night')
      await user.click(within(row).getByRole('button', { name: /cancel booking/i }))
      return { row, dialog: await findDialog(/cancel this booking/i) }
    }

    it('cancels with exactly one POST after confirming in a dialog, and shows it as cancelled', async () => {
      const { api, token, user } = await openMyBookings([booking({ id: 'booking-1' })])
      const { row, dialog } = await openCancelDialog(user)

      expect(dialog).toHaveAttribute('role', 'alertdialog')
      await user.click(within(dialog).getByRole('button', { name: /cancel booking/i }))

      expect(await within(row).findByText(/^cancelled$/i)).toBeInTheDocument()
      expect(queryDialogs()).toHaveLength(0)
      expect(within(row).queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument()
      const posts = api.requests('POST', '/api/bookings/booking-1/cancel')
      expect(posts).toHaveLength(1)
      expect(posts[0].headers.get('Authorization')).toBe(`Bearer ${token}`)
    })

    it('sends no request when the user keeps the booking', async () => {
      const { api, user } = await openMyBookings([booking({ id: 'booking-1' })])
      const { row, dialog } = await openCancelDialog(user)

      await user.click(within(dialog).getByRole('button', { name: /keep booking/i }))

      await wait()
      expect(queryDialogs()).toHaveLength(0)
      expect(api.requests('POST')).toHaveLength(0)
      expect(within(row).getByText(/^confirmed$/i)).toBeInTheDocument()
    })

    it('treats Escape as Keep booking: closes the dialog, sends nothing and returns focus', async () => {
      const { api, user } = await openMyBookings([booking({ id: 'booking-1' })])
      const { row, dialog } = await openCancelDialog(user)
      expect(within(dialog).queryByRole('button', { name: /^close$/i })).not.toBeInTheDocument()

      await user.keyboard('{Escape}')

      await waitFor(() => expect(queryDialogs()).toHaveLength(0))
      expect(api.requests('POST')).toHaveLength(0)
      expect(within(row).getByRole('button', { name: /cancel booking/i })).toHaveFocus()
    })

    it('sends only one POST when the confirm button is double-clicked while pending', async () => {
      const { api, user } = await openMyBookings([booking({ id: 'booking-1' })])
      const held = api.holdNext('POST', '/api/bookings/booking-1/cancel')
      const { row, dialog } = await openCancelDialog(user)

      await user.dblClick(within(dialog).getByRole('button', { name: /cancel booking/i }))

      await waitFor(() => expect(api.requests('POST')).toHaveLength(1))
      await wait()
      expect(api.requests('POST')).toHaveLength(1)

      held.release()
      expect(await within(row).findByText(/^cancelled$/i)).toBeInTheDocument()
    })

    it('shows the server error and keeps the booking confirmed when cancelling fails', async () => {
      const { api, user } = await openMyBookings([booking({ id: 'booking-1' })])
      api.respondOnce('POST', 400, { error: 'This event has already started, so the booking can no longer be cancelled' })
      const { row, dialog } = await openCancelDialog(user)

      await user.click(within(dialog).getByRole('button', { name: /cancel booking/i }))

      expect(await within(row).findByRole('alert')).toHaveTextContent(/already started/i)
      expect(within(row).getByText(/^confirmed$/i)).toBeInTheDocument()
    })

    it('offers no cancel option for a booking that is already cancelled', async () => {
      await openMyBookings([booking({ id: 'booking-1', status: 'cancelled', cancelledAt: '2029-02-03T10:00:00.000Z' })])

      const row = await bookingRow('Rock Night')
      expect(within(row).getByText(/^cancelled$/i)).toBeInTheDocument()
      expect(within(row).queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument()
    })

    it('updates the booking to cancelled and hides the cancel button if the server returns 409 already cancelled', async () => {
      const { api, user } = await openMyBookings([booking({ id: 'booking-1' })])
      api.respondOnce('POST', 409, { error: 'This booking is already cancelled' })
      const { row, dialog } = await openCancelDialog(user)

      await user.click(within(dialog).getByRole('button', { name: /cancel booking/i }))

      expect(await within(row).findByText(/^cancelled$/i)).toBeInTheDocument()
      expect(within(row).queryByRole('button', { name: /cancel booking/i })).not.toBeInTheDocument()
      expect(within(row).queryByRole('alert')).not.toBeInTheDocument()
    })
  })

  it('loads bookings when legacy records omit tickets, inferring count from price or omitting it for free events', async () => {
    const api = installFakeEventsApi([rockNight])
    api.respondOnce('GET', 200, {
      bookings: [
        {
          id: '6b1e93c2f583282ea5e8738f',
          userId: '6b1e5efba09e2edbfd11ab48',
          tickets: 1,
          unitPrice: 0.07,
          totalPrice: 0.07,
          status: 'confirmed',
          bookedAt: '2026-12-13T12:46:58.893Z',
          cancelledAt: null,
          event: { id: 'evt-1', code: '12', name: 'Explicit One Ticket', venue: 'fwef', category: 'fewrb', startsAt: '2030-06-15T19:30:00.000Z', image: null },
        },
        {
          id: 'b-paid-no-tickets',
          userId: '6b1e5efba09e2edbfd11ab48',
          unitPrice: 0.07,
          totalPrice: 0.77,
          status: 'confirmed',
          bookedAt: '2026-12-13T12:57:48.884Z',
          cancelledAt: null,
          event: { id: 'evt-paid', code: '12', name: 'Paid Legacy Show', venue: 'Arena A', category: 'Concert', startsAt: '2030-06-15T19:30:00.000Z', image: null },
        },
        {
          id: 'b-free-no-tickets',
          userId: '6b1e5efba09e2edbfd11ab48',
          unitPrice: 0,
          totalPrice: 0,
          status: 'confirmed',
          bookedAt: '2026-12-13T12:57:48.884Z',
          cancelledAt: null,
          event: { id: 'evt-free', code: '132W', name: 'Free Legacy Show', venue: 'Hall B', category: 'Workshop', startsAt: '2030-07-15T19:30:00.000Z', image: null },
        },
        {
          id: '6b1e7f66a0a784e50e4df230',
          userId: '6b1e5efba09e2edbfd11ab48',
          unitPrice: 0.07,
          totalPrice: 0.28,
          status: 'confirmed',
          bookedAt: '2026-12-13T12:57:48.884Z',
          cancelledAt: null,
          event: { id: 'evt-paid-4', code: '12', name: 'Paid Four Legacy Show', venue: 'Arena C', category: 'Concert', startsAt: '2030-08-15T19:30:00.000Z', image: null },
        },
      ],
    })
    signInAs()
    const user = userEvent.setup()
    visit('/bookings')

    const explicitRow = await bookingRow('Explicit One Ticket')
    expect(within(explicitRow).getByText(/1 ticket\b/i)).toBeInTheDocument()

    const paidRow = await bookingRow('Paid Legacy Show')
    expect(within(paidRow).getByText(/11 tickets/i)).toBeInTheDocument()

    const paidFourRow = await bookingRow('Paid Four Legacy Show')
    expect(within(paidFourRow).getByText(/4 tickets/i)).toBeInTheDocument()

    const freeRow = await bookingRow('Free Legacy Show')
    expect(freeRow.textContent).not.toMatch(/null/i)
    await user.click(within(freeRow).getByRole('button', { name: /cancel booking/i }))
    const dialog = await findDialog(/cancel this booking/i)
    expect(dialog.textContent).not.toMatch(/null/i)

    api.respondOnce('POST', 200, {
      booking: {
        id: 'b-free-no-tickets',
        userId: '6b1e5efba09e2edbfd11ab48',
        unitPrice: 0,
        totalPrice: 0,
        status: 'cancelled',
        bookedAt: '2026-12-13T12:57:48.884Z',
        cancelledAt: '2026-12-13T13:00:00.000Z',
        event: { id: 'evt-free', code: '132W', name: 'Free Legacy Show', venue: 'Hall B', category: 'Workshop', startsAt: '2030-07-15T19:30:00.000Z', image: null },
      },
      seatsAvailable: 10,
    })
    await user.click(within(dialog).getByRole('button', { name: /^cancel booking$/i }))
    expect(within(await bookingRow('Free Legacy Show')).getByText(/^cancelled$/i)).toBeInTheDocument()
  })
})

describe('Booking pages are reachable from the header', () => {
  it('links My bookings in the main navigation', async () => {
    installFakeEventsApi([rockNight], [booking({ id: 'booking-1' })])
    signInAs()
    const user = userEvent.setup()
    visit('/events')
    await findEventsPage()

    await user.click(within(screen.getByRole('navigation', { name: /main/i })).getByRole('link', { name: /my bookings/i }))

    expect(await screen.findByRole('heading', { level: 1, name: /my bookings/i })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/bookings')
  })
})
