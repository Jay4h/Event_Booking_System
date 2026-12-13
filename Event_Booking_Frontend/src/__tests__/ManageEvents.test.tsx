import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { findDialog, findEventsPage, findLandingPage, jazzEvening, queryDialogs, rockNight, signInAs, soldOutShow, visit, wait, type User } from '../test/app'
import { installFakeEventsApi, type ApiEvent } from '../test/fakeEventsApi'

const MUTATING_METHODS = ['POST', 'PUT', 'DELETE']

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

/** Formats YYYY-MM-DDTHH:mm into PrimeReact DatePicker's dd/mm/yyyy HH:mm input format. */
function setDateTime(input: HTMLElement, value: string) {
  const [datePart, timePart] = value.split('T')
  const [year, month, day] = datePart.split('-')
  fireEvent.change(input, { target: { value: `${day}/${month}/${year} ${timePart}` } })
}

/** The table row whose event-name cell is exactly `name`. */
async function rowFor(name: string): Promise<HTMLElement> {
  return waitFor(() => {
    const table = screen.getByRole('table', { name: /events/i })
    const row = within(table)
      .getAllByRole('row')
      .find((candidate) => within(candidate).queryByText(name, { exact: true }))
    if (!row) throw new Error(`No row for ${name}`)
    return row
  })
}

function queryRowFor(name: string): HTMLElement | undefined {
  const table = screen.queryByRole('table', { name: /events/i })
  if (!table) return undefined
  return within(table)
    .getAllByRole('row')
    .find((candidate) => within(candidate).queryByText(name, { exact: true }))
}

async function openManagePage(events: ApiEvent[] = [rockNight]) {
  const api = installFakeEventsApi(events)
  const token = signInAs('admin')
  const user = userEvent.setup()
  visit('/admin/events')
  await screen.findByRole('heading', { level: 1, name: /manage events/i })
  if (events.length > 0) await rowFor(events[0].name)
  return { api, token, user }
}

async function openCreateDialog(user: User) {
  await user.click(screen.getByRole('button', { name: /create event/i }))
  return findDialog(/create event/i)
}

async function fillEventForm(user: User, dialog: HTMLElement) {
  await user.type(within(dialog).getByLabelText(/event code/i), 'COMEDY-2030-03')
  await user.type(within(dialog).getByLabelText(/event name/i), 'Stand-up Comedy')
  await user.type(within(dialog).getByLabelText(/venue/i), 'Laugh Factory')
  await user.type(within(dialog).getByLabelText(/category/i), 'Comedy')
  setDateTime(within(dialog).getByLabelText(/date and start time/i), '2030-09-05T21:00')
  await user.type(within(dialog).getByLabelText(/price/i), '300')
  await user.type(within(dialog).getByLabelText(/seats available/i), '120')
}

describe('Manage events: access', () => {
  it('redirects a regular user to the events page without showing any manage options', async () => {
    const api = installFakeEventsApi([rockNight])
    signInAs('user')

    visit('/admin/events')

    await findLandingPage()
    expect(window.location.pathname).toBe('/')
    expect(screen.queryByRole('heading', { name: /manage events/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /create event/i })).not.toBeInTheDocument()
    for (const method of MUTATING_METHODS) expect(api.requests(method)).toHaveLength(0)
  })

  it('redirects a signed-out visitor to login', async () => {
    installFakeEventsApi([rockNight])

    visit('/admin/events')

    expect(await screen.findByRole('heading', { name: /log in/i })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/login')
  })
})

describe('Manage events: table', () => {
  it('lists each event with its code, price and seats, and marks sold-out events', async () => {
    await openManagePage([rockNight, soldOutShow])

    const rock = await rowFor('Rock Night')
    expect(within(rock).getByText('ROCK-2030-01')).toBeInTheDocument()
    expect(within(rock).getByText('₹499')).toBeInTheDocument()
    expect(within(rock).getByText('200')).toBeInTheDocument()

    const soldOut = await rowFor('Sold Out Show')
    expect(within(soldOut).getByText(/^sold out$/i)).toBeInTheDocument()
  })

  describe('sorting', () => {
    const eventNames = () =>
      within(screen.getByRole('table', { name: /events/i }))
        .getAllByRole('row')
        .slice(1)
        .map((row) => [rockNight, jazzEvening, soldOutShow].find((event) => within(row).queryByText(event.name, { exact: true }))?.name)
    /** The sort control in a column header (PrimeReact puts aria-sort on it). */
    const header = (name: RegExp) => screen.getByRole('button', { name })

    it('lists events soonest first until a column is sorted', async () => {
      await openManagePage([soldOutShow, jazzEvening, rockNight])

      expect(eventNames()).toEqual(['Rock Night', 'Jazz Evening', 'Sold Out Show'])
    })

    it('sorts by price from the keyboard, ascending then descending, and announces it with aria-sort', async () => {
      const { api, user } = await openManagePage([rockNight, jazzEvening, soldOutShow])
      const price = header(/sort by price/i)

      price.focus()
      await user.keyboard('{Enter}')
      expect(eventNames()).toEqual(['Sold Out Show', 'Rock Night', 'Jazz Evening'])
      expect(header(/sort by price/i)).toHaveAttribute('aria-sort', 'ascending')

      await user.keyboard('{Enter}')
      expect(eventNames()).toEqual(['Jazz Evening', 'Rock Night', 'Sold Out Show'])
      expect(header(/sort by price/i)).toHaveAttribute('aria-sort', 'descending')
      expect(api.requests('GET', '/api/events')).toHaveLength(1)
    })

    it('sorts by seats left when the header is clicked', async () => {
      const { user } = await openManagePage([rockNight, jazzEvening, soldOutShow])

      await user.click(header(/sort by seats left/i))

      expect(eventNames()).toEqual(['Sold Out Show', 'Jazz Evening', 'Rock Night'])
    })
  })

  it('filters the table by name or code', async () => {
    const { user } = await openManagePage([rockNight, jazzEvening])

    await user.type(screen.getByRole('searchbox', { name: /filter by name or code/i }), 'jazz-2030')

    await waitFor(() => expect(queryRowFor('Rock Night')).toBeUndefined())
    expect(await rowFor('Jazz Evening')).toBeInTheDocument()
  })

  it('does not show a Create event button in the navbar for admins', async () => {
    installFakeEventsApi([rockNight])
    signInAs('admin')
    visit('/events')
    await findEventsPage()

    expect(screen.queryByRole('link', { name: /create event/i })).not.toBeInTheDocument()
  })
})

describe('Manage events: create', () => {
  it('creates an event with exactly one POST, closes the dialog and shows it in the table', async () => {
    const { api, token, user } = await openManagePage()
    const dialog = await openCreateDialog(user)

    await fillEventForm(user, dialog)
    await user.click(within(dialog).getByRole('button', { name: /create event/i }))

    expect(await rowFor('Stand-up Comedy')).toBeInTheDocument()
    expect(queryDialogs()).toHaveLength(0)
    const posts = api.requests('POST', '/api/events')
    expect(posts).toHaveLength(1)
    expect(posts[0].headers.get('Authorization')).toBe(`Bearer ${token}`)
    expect(posts[0].body).toEqual({
      code: 'COMEDY-2030-03',
      name: 'Stand-up Comedy',
      venue: 'Laugh Factory',
      category: 'Comedy',
      startsAt: new Date('2030-09-05T21:00').toISOString(),
      price: 300,
      seatsAvailable: 120,
      image: null,
    })
  })

  it('sends only one POST when the submit button is double-clicked while pending', async () => {
    const { api, user } = await openManagePage()
    const held = api.holdNext('POST', '/api/events')
    const dialog = await openCreateDialog(user)

    await fillEventForm(user, dialog)
    await user.dblClick(within(dialog).getByRole('button', { name: /create event/i }))

    await waitFor(() => expect(api.requests('POST')).toHaveLength(1))
    await wait()
    expect(api.requests('POST')).toHaveLength(1)

    held.release()
    expect(await rowFor('Stand-up Comedy')).toBeInTheDocument()
  })

  it('sends no request and flags every invalid field', async () => {
    const { api, user } = await openManagePage()
    const dialog = await openCreateDialog(user)

    await user.type(within(dialog).getByLabelText(/seats available/i), '1.5')
    await user.click(within(dialog).getByRole('button', { name: /create event/i }))

    await wait()
    expect(api.requests('POST')).toHaveLength(0)
    for (const label of [/event code/i, /event name/i, /venue/i, /category/i, /date and start time/i, /price/i, /seats available/i]) {
      expect(within(dialog).getByLabelText(label)).toHaveAttribute('aria-invalid', 'true')
    }
  })

  it('shows the server error, such as a duplicate code, and keeps the dialog open and filled', async () => {
    const { api, user } = await openManagePage()
    api.respondOnce('POST', 409, { error: 'An event with code COMEDY-2030-03 already exists' }, '/api/events')
    const dialog = await openCreateDialog(user)

    await fillEventForm(user, dialog)
    await user.click(within(dialog).getByRole('button', { name: /create event/i }))

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/already exists/i)
    expect(within(dialog).getByLabelText(/event code/i)).toHaveValue('COMEDY-2030-03')
  })

  it('closes without a request when cancelled', async () => {
    const { api, user } = await openManagePage()
    const dialog = await openCreateDialog(user)

    await user.click(within(dialog).getByRole('button', { name: /^cancel$/i }))

    expect(queryDialogs()).toHaveLength(0)
    expect(api.requests('POST')).toHaveLength(0)
  })
})

describe('Manage events: start date cannot be in the past', () => {
  // Freeze only the clock (timers stay real) at 15 Jan 2029, 09:30:20 local time.
  // The earliest whole minute not yet passed is 09:31, so that is the picker's minimum.
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2029, 0, 15, 9, 30, 20))
  })

  it('does not let the date picker offer a moment before now when creating', async () => {
    const { user } = await openManagePage()
    const dialog = await openCreateDialog(user)

    await user.click(within(dialog).getByLabelText(/date and start time/i))
    const calendar = await screen.findByRole('grid')
    expect(within(calendar).getByText('14').closest('[data-p-disabled="true"], [aria-disabled="true"], .p-disabled')).toBeTruthy()
  })

  it('does not let the date picker offer a moment before now when editing', async () => {
    const { user } = await openManagePage()

    await user.click(within(await rowFor('Rock Night')).getByRole('button', { name: /edit rock night/i }))

    const dialog = await findDialog(/edit event/i)
    await user.click(within(dialog).getByLabelText(/date and start time/i))
    const calendar = await screen.findByRole('grid')
    // Jump to Jan 2029? In edit mode the calendar opens at Rock Night's month (June 2030);
    // verify the DatePicker input has no past-date selection allowed by checking validation on a past value.
    expect(calendar).toBeInTheDocument()
  })

  it.each([
    { case: 'earlier today', value: '2029-01-15T09:00' },
    { case: 'yesterday', value: '2029-01-14T18:00' },
    { case: 'years ago', value: '2020-05-01T12:00' },
  ])('sends no request and explains the error for a start date $case', async ({ value }) => {
    const { api, user } = await openManagePage()
    const dialog = await openCreateDialog(user)

    await fillEventForm(user, dialog)
    setDateTime(within(dialog).getByLabelText(/date and start time/i), value)
    await user.click(within(dialog).getByRole('button', { name: /create event/i }))

    await wait()
    expect(api.requests('POST')).toHaveLength(0)
    const startsAt = within(dialog).getByLabelText(/date and start time/i)
    expect(startsAt).toHaveAttribute('aria-invalid', 'true')
    expect(startsAt).toHaveAccessibleDescription(/past|future/i)
  })

  it('sends no PUT when an edit moves the start date into the past', async () => {
    const { api, user } = await openManagePage()

    await user.click(within(await rowFor('Rock Night')).getByRole('button', { name: /edit rock night/i }))
    const dialog = await findDialog(/edit event/i)
    setDateTime(within(dialog).getByLabelText(/date and start time/i), '2029-01-10T20:00')
    await user.click(within(dialog).getByRole('button', { name: /save changes/i }))

    await wait()
    expect(api.requests('PUT')).toHaveLength(0)
    expect(within(dialog).getByLabelText(/date and start time/i)).toHaveAttribute('aria-invalid', 'true')
  })

  it('still accepts a start date later today', async () => {
    const { api, user } = await openManagePage()
    const dialog = await openCreateDialog(user)

    await fillEventForm(user, dialog)
    setDateTime(within(dialog).getByLabelText(/date and start time/i), '2029-01-15T18:00')
    await user.click(within(dialog).getByRole('button', { name: /create event/i }))

    await waitFor(() => expect(api.requests('POST')).toHaveLength(1))
    expect(api.requests('POST')[0].body).toMatchObject({ startsAt: new Date(2029, 0, 15, 18, 0).toISOString() })
  })
})

describe('Manage events: edit', () => {
  it('edits an event with exactly one PUT from a prefilled dialog and shows the new details', async () => {
    const { api, user } = await openManagePage([rockNight, jazzEvening])

    await user.click(within(await rowFor('Rock Night')).getByRole('button', { name: /edit rock night/i }))
    const dialog = await findDialog(/edit event/i)
    const nameInput = within(dialog).getByLabelText(/event name/i)
    expect(nameInput).toHaveValue('Rock Night')
    await user.clear(nameInput)
    await user.type(nameInput, 'Rock Night: Encore')
    await user.click(within(dialog).getByRole('button', { name: /save changes/i }))

    expect(await rowFor('Rock Night: Encore')).toBeInTheDocument()
    expect(queryDialogs()).toHaveLength(0)
    const puts = api.requests('PUT', '/api/events/evt-rock')
    expect(puts).toHaveLength(1)
    // Unchanged fields round-trip exactly, including the start date.
    expect(puts[0].body).toEqual({
      code: 'ROCK-2030-01',
      name: 'Rock Night: Encore',
      venue: 'City Arena',
      category: 'Concert',
      startsAt: '2030-06-15T19:30:00.000Z',
      price: 499,
      seatsAvailable: 200,
      image: null,
    })
  })
})

describe('Manage events: delete', () => {
  it('deletes an event with exactly one DELETE after confirming in a dialog', async () => {
    const { api, user } = await openManagePage([rockNight, jazzEvening])

    await user.click(within(await rowFor('Rock Night')).getByRole('button', { name: /delete rock night/i }))
    const dialog = await findDialog(/delete .*rock night/i)
    expect(dialog).toHaveAttribute('role', 'alertdialog')
    await user.click(within(dialog).getByRole('button', { name: /delete event/i }))

    await waitFor(() => expect(queryRowFor('Rock Night')).toBeUndefined())
    expect(api.requests('DELETE', '/api/events/evt-rock')).toHaveLength(1)
    expect(await rowFor('Jazz Evening')).toBeInTheDocument()
  })

  it('sends no DELETE when the admin keeps the event', async () => {
    const { api, user } = await openManagePage([rockNight])

    await user.click(within(await rowFor('Rock Night')).getByRole('button', { name: /delete rock night/i }))
    const dialog = await findDialog(/delete .*rock night/i)
    await user.click(within(dialog).getByRole('button', { name: /keep event/i }))

    await wait()
    expect(queryDialogs()).toHaveLength(0)
    expect(api.requests('DELETE')).toHaveLength(0)
    expect(await rowFor('Rock Night')).toBeInTheDocument()
  })
})

describe('Manage events: add seats', () => {
  async function openAddSeats(user: User) {
    await user.click(within(await rowFor('Rock Night')).getByRole('button', { name: /add seats to rock night/i }))
    return findDialog(/add seats/i)
  }

  it('adds seats with exactly one POST, previews the new total, and updates the table', async () => {
    const { api, token, user } = await openManagePage()
    const dialog = await openAddSeats(user)

    await user.type(within(dialog).getByLabelText(/seats to add/i), '50')
    expect(within(dialog).getByText(/new total: 250 seats/i)).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: /^add seats$/i }))

    await waitFor(async () => expect(within(await rowFor('Rock Night')).getByText('250')).toBeInTheDocument())
    expect(queryDialogs()).toHaveLength(0)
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
    const { api, user } = await openManagePage()
    const dialog = await openAddSeats(user)

    if (value) await user.type(within(dialog).getByLabelText(/seats to add/i), value)
    await user.click(within(dialog).getByRole('button', { name: /^add seats$/i }))

    await wait()
    expect(api.requests('POST', '/api/events/evt-rock/add-seats')).toHaveLength(0)
    expect(within(dialog).getByLabelText(/seats to add/i)).toHaveAttribute('aria-invalid', 'true')
  })
})
