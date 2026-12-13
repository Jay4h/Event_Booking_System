import { StrictMode } from 'react'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { installFakeEventsApi, type ApiEvent } from '../test/fakeEventsApi'
import { fakeJwt } from '../test/fakeJwt'

const SESSION_STORAGE_KEY = 'eventBooking.session'

const rockNight: ApiEvent = {
  id: 'evt-rock',
  code: 'ROCK-2030-01',
  name: 'Rock Night',
  venue: 'City Arena',
  category: 'Music',
  startsAt: '2030-06-15T19:30:00.000Z',
  price: 499,
  seatsAvailable: 200,
}

const jazzEvening: ApiEvent = {
  id: 'evt-jazz',
  code: 'JAZZ-2030-02',
  name: 'Jazz Evening',
  venue: 'Blue Note Hall',
  category: 'Music',
  startsAt: '2030-07-01T20:00:00.000Z',
  price: 899,
  seatsAvailable: 80,
}

/** Stores a signed-in session for the given role and returns its token. */
function signInAs(role: 'user' | 'admin'): string {
  const token = fakeJwt(60 * 60, role)
  const user = { id: '64b7f0c2a1b2c3d4e5f60718', name: role === 'admin' ? 'Ada Admin' : 'Asha Patel', email: `${role}@example.com`, role }
  localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({ token, user }))
  return token
}

function visit(path: string) {
  window.history.pushState(null, '', path)
  render(<App />)
}

/** datetime-local inputs take a complete value in one change, like a browser picker. */
function setDateTime(input: HTMLElement, value: string) {
  fireEvent.change(input, { target: { value } })
}

const MUTATING_METHODS = ['POST', 'PUT', 'DELETE']

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('Upcoming events on the dashboard', () => {
  it('sends only one events request when StrictMode replays the load effect', async () => {
    const api = installFakeEventsApi([rockNight])
    signInAs('admin')
    window.history.pushState(null, '', '/admin/events')

    render(
      <StrictMode>
        <App />
      </StrictMode>,
    )

    expect(await screen.findByRole('heading', { name: 'Manage events' })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Rock Night' })).toBeInTheDocument()
    expect(api.requests('GET', '/api/events')).toHaveLength(1)
  })

  it('lists upcoming events from the API, sending the bearer token', async () => {
    const api = installFakeEventsApi([jazzEvening, rockNight])
    const token = signInAs('user')

    visit('/dashboard')

    const list = await screen.findByRole('list', { name: /upcoming events/i })
    const items = within(list).getAllByRole('listitem')
    expect(items.map((item) => within(item).getByRole('heading').textContent)).toEqual(['Rock Night', 'Jazz Evening'])
    expect(within(items[0]).getByText(/city arena/i)).toBeInTheDocument()

    const [listRequest] = api.requests('GET', '/api/events')
    expect(listRequest.headers.get('Authorization')).toBe(`Bearer ${token}`)
  })

  it('shows a friendly message when there are no upcoming events', async () => {
    installFakeEventsApi([])
    signInAs('user')

    visit('/dashboard')

    expect(await screen.findByText(/no upcoming events/i)).toBeInTheDocument()
  })

  it('shows an error when the events cannot be loaded', async () => {
    const api = installFakeEventsApi([rockNight])
    api.respondOnce('GET', 500, { error: 'Internal server error' })
    signInAs('user')

    visit('/dashboard')

    expect(await screen.findByRole('alert')).toHaveTextContent(/.+/)
  })

  it('shows a regular user no manage-events options', async () => {
    installFakeEventsApi([rockNight])
    signInAs('user')

    visit('/dashboard')

    await screen.findByRole('heading', { name: 'Rock Night' })
    expect(screen.queryByRole('link', { name: /manage events/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /edit|delete|add event/i })).not.toBeInTheDocument()
  })

  it('shows an admin a link to manage events', async () => {
    installFakeEventsApi([rockNight])
    signInAs('admin')
    const user = userEvent.setup()

    visit('/dashboard')
    await user.click(await screen.findByRole('link', { name: /manage events/i }))

    expect(await screen.findByRole('heading', { name: /manage events/i })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/admin/events')
  })
})

describe('Admin-only manage events page', () => {
  it('redirects a regular user to the dashboard without showing any manage options', async () => {
    const api = installFakeEventsApi([rockNight])
    signInAs('user')

    visit('/admin/events')

    expect(await screen.findByRole('heading', { name: /dashboard/i })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/dashboard')
    expect(screen.queryByRole('heading', { name: /manage events/i })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /add event/i })).not.toBeInTheDocument()
    for (const method of MUTATING_METHODS) expect(api.requests(method)).toHaveLength(0)
  })

  it('redirects a signed-out visitor to login', async () => {
    installFakeEventsApi([rockNight])

    visit('/admin/events')

    expect(await screen.findByRole('heading', { name: /log in/i })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/login')
  })
})

describe('Managing events as an admin', () => {
  async function openManagePage(events: ApiEvent[] = [rockNight]) {
    const api = installFakeEventsApi(events)
    const token = signInAs('admin')
    const user = userEvent.setup()
    visit('/admin/events')
    await screen.findByRole('heading', { name: /manage events/i })
    return { api, token, user }
  }

  async function fillEventForm(user: ReturnType<typeof userEvent.setup>) {
    await user.type(screen.getByLabelText(/code/i), 'COMEDY-2030-03')
    await user.type(screen.getByLabelText(/^name/i), 'Stand-up Comedy')
    await user.type(screen.getByLabelText(/venue/i), 'Laugh Factory')
    await user.type(screen.getByLabelText(/category/i), 'Comedy')
    setDateTime(screen.getByLabelText(/starts at/i), '2030-09-05T21:00')
    await user.type(screen.getByLabelText(/price/i), '300')
    await user.type(screen.getByLabelText(/seats available/i), '120')
  }

  it('adds an event with exactly one POST and shows it in the list', async () => {
    const { api, token, user } = await openManagePage()

    await fillEventForm(user)
    await user.click(screen.getByRole('button', { name: /add event/i }))

    expect(await screen.findByRole('heading', { name: 'Stand-up Comedy' })).toBeInTheDocument()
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
    })
  })

  it('sends only one POST when Add event is double-clicked while pending', async () => {
    const { api, user } = await openManagePage()
    const held = api.holdNext('POST')

    await fillEventForm(user)
    await user.dblClick(screen.getByRole('button', { name: /add event/i }))

    await waitFor(() => expect(api.requests('POST')).toHaveLength(1))
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(api.requests('POST')).toHaveLength(1)

    held.release()
    expect(await screen.findByRole('heading', { name: 'Stand-up Comedy' })).toBeInTheDocument()
  })

  it('sends no request and flags the fields when the form is invalid', async () => {
    const { api, user } = await openManagePage()

    await user.type(screen.getByLabelText(/seats available/i), '1.5')
    await user.click(screen.getByRole('button', { name: /add event/i }))

    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(api.requests('POST')).toHaveLength(0)
    for (const label of [/code/i, /^name/i, /venue/i, /category/i, /starts at/i, /price/i, /seats available/i]) {
      expect(screen.getByLabelText(label)).toHaveAttribute('aria-invalid', 'true')
    }
  })

  it('shows the server error, such as a duplicate code, and keeps the form filled', async () => {
    const { api, user } = await openManagePage()
    api.respondOnce('POST', 409, { error: 'An event with code COMEDY-2030-03 already exists' })

    await fillEventForm(user)
    await user.click(screen.getByRole('button', { name: /add event/i }))

    expect(await screen.findByRole('alert')).toHaveTextContent(/already exists/i)
    expect(screen.getByLabelText(/code/i)).toHaveValue('COMEDY-2030-03')
  })

  describe('start date cannot be in the past', () => {
    // Freeze only the clock (timers stay real) at 15 Jan 2029, 09:30:20 local time.
    // The earliest whole minute not yet passed is 09:31, so that is the picker's minimum.
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date(2029, 0, 15, 9, 30, 20))
    })

    afterEach(() => {
      vi.useRealTimers()
    })

    it('does not let the date picker offer a moment before now when adding', async () => {
      await openManagePage()

      expect(screen.getByLabelText(/starts at/i)).toHaveAttribute('min', '2029-01-15T09:31')
    })

    it('does not let the date picker offer a moment before now when editing', async () => {
      const { user } = await openManagePage([rockNight])

      await user.click(screen.getByRole('button', { name: /edit rock night/i }))

      expect(screen.getByLabelText(/starts at/i)).toHaveAttribute('min', '2029-01-15T09:31')
    })

    it.each([
      { case: 'earlier today', value: '2029-01-15T09:00' },
      { case: 'yesterday', value: '2029-01-14T18:00' },
      { case: 'years ago', value: '2020-05-01T12:00' },
    ])('sends no request and explains the error for a start date $case', async ({ value }) => {
      const { api, user } = await openManagePage()

      await fillEventForm(user)
      setDateTime(screen.getByLabelText(/starts at/i), value)
      await user.click(screen.getByRole('button', { name: /add event/i }))

      await new Promise((resolve) => setTimeout(resolve, 50))
      expect(api.requests('POST')).toHaveLength(0)
      const startsAt = screen.getByLabelText(/starts at/i)
      expect(startsAt).toHaveAttribute('aria-invalid', 'true')
      expect(startsAt).toHaveAccessibleDescription(/past|future/i)
    })

    it('sends no PUT when an edit moves the start date into the past', async () => {
      const { api, user } = await openManagePage([rockNight])

      await user.click(screen.getByRole('button', { name: /edit rock night/i }))
      setDateTime(screen.getByLabelText(/starts at/i), '2029-01-10T20:00')
      await user.click(screen.getByRole('button', { name: /save changes/i }))

      await new Promise((resolve) => setTimeout(resolve, 50))
      expect(api.requests('PUT')).toHaveLength(0)
      expect(screen.getByLabelText(/starts at/i)).toHaveAttribute('aria-invalid', 'true')
    })

    it('still accepts a start date later today', async () => {
      const { api, user } = await openManagePage()

      await fillEventForm(user)
      setDateTime(screen.getByLabelText(/starts at/i), '2029-01-15T18:00')
      await user.click(screen.getByRole('button', { name: /add event/i }))

      await waitFor(() => expect(api.requests('POST')).toHaveLength(1))
      expect(api.requests('POST')[0].body).toMatchObject({ startsAt: new Date(2029, 0, 15, 18, 0).toISOString() })
    })
  })

  it('edits an event with exactly one PUT and shows the new details', async () => {
    const { api, user } = await openManagePage([rockNight, jazzEvening])

    await user.click(screen.getByRole('button', { name: /edit rock night/i }))
    const nameInput = screen.getByLabelText(/^name/i)
    expect(nameInput).toHaveValue('Rock Night')
    await user.clear(nameInput)
    await user.type(nameInput, 'Rock Night: Encore')
    await user.click(screen.getByRole('button', { name: /save changes/i }))

    expect(await screen.findByRole('heading', { name: 'Rock Night: Encore' })).toBeInTheDocument()
    const puts = api.requests('PUT', '/api/events/evt-rock')
    expect(puts).toHaveLength(1)
    // Unchanged fields round-trip exactly, including the start date.
    expect(puts[0].body).toEqual({
      code: 'ROCK-2030-01',
      name: 'Rock Night: Encore',
      venue: 'City Arena',
      category: 'Music',
      startsAt: '2030-06-15T19:30:00.000Z',
      price: 499,
      seatsAvailable: 200,
    })
  })

  it('deletes an event with exactly one DELETE after confirming', async () => {
    const { api, user } = await openManagePage([rockNight, jazzEvening])
    vi.spyOn(window, 'confirm').mockReturnValue(true)

    await user.click(screen.getByRole('button', { name: /delete rock night/i }))

    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Rock Night' })).not.toBeInTheDocument())
    expect(api.requests('DELETE', '/api/events/evt-rock')).toHaveLength(1)
    expect(screen.getByRole('heading', { name: 'Jazz Evening' })).toBeInTheDocument()
  })

  it('sends no DELETE when the admin cancels the confirmation', async () => {
    const { api, user } = await openManagePage([rockNight])
    vi.spyOn(window, 'confirm').mockReturnValue(false)

    await user.click(screen.getByRole('button', { name: /delete rock night/i }))

    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(api.requests('DELETE')).toHaveLength(0)
    expect(screen.getByRole('heading', { name: 'Rock Night' })).toBeInTheDocument()
  })
})
