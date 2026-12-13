import { act, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { installFakeEventsApi, type ApiEvent } from '../test/fakeEventsApi'
import { fakeJwt } from '../test/fakeJwt'

const SESSION_STORAGE_KEY = 'eventBooking.session'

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

function signInAs(role: 'user' | 'admin' = 'user'): string {
  const token = fakeJwt(60 * 60, role)
  const user = { id: '64b7f0c2a1b2c3d4e5f60718', name: role === 'admin' ? 'Ada Admin' : 'Asha Patel', email: `${role}@example.com`, role }
  localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({ token, user }))
  return token
}

function visit(path: string) {
  window.history.pushState(null, '', path)
  return render(<App />)
}

async function expectOnLoginPage() {
  expect(await screen.findByRole('heading', { name: /log in/i })).toBeInTheDocument()
  expect(window.location.pathname).toBe('/login')
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Logging out', () => {
  it.each([
    { page: 'the dashboard', path: '/dashboard', role: 'user' as const, heading: /dashboard/i },
    { page: 'my bookings', path: '/bookings', role: 'user' as const, heading: /my bookings/i },
    { page: 'manage events', path: '/admin/events', role: 'admin' as const, heading: /manage events/i },
  ])('is available from $page and returns the user to login', async ({ path, role, heading }) => {
    installFakeEventsApi([rockNight])
    signInAs(role)
    const user = userEvent.setup()
    visit(path)
    await screen.findByRole('heading', { name: heading })

    await user.click(screen.getByRole('button', { name: /log out/i }))

    await expectOnLoginPage()
    expect(screen.getByRole('status')).toHaveTextContent(/logged out/i)
  })

  it('forgets the stored session', async () => {
    installFakeEventsApi([rockNight])
    signInAs()
    const user = userEvent.setup()
    visit('/dashboard')

    await user.click(await screen.findByRole('button', { name: /log out/i }))

    await expectOnLoginPage()
    expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull()
  })

  it('revokes the token on the server with exactly one logout request', async () => {
    const api = installFakeEventsApi([rockNight])
    const token = signInAs()
    const user = userEvent.setup()
    visit('/dashboard')

    await user.click(await screen.findByRole('button', { name: /log out/i }))

    await expectOnLoginPage()
    const logouts = api.requests('POST', '/api/auth/logout')
    expect(logouts).toHaveLength(1)
    expect(logouts[0].headers.get('Authorization')).toBe(`Bearer ${token}`)
  })

  it('sends only one logout request when Log out is double-clicked', async () => {
    const api = installFakeEventsApi([rockNight])
    signInAs()
    const user = userEvent.setup()
    visit('/dashboard')
    const held = api.holdNext('POST', '/api/auth/logout')

    await user.dblClick(await screen.findByRole('button', { name: /log out/i }))
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(api.requests('POST', '/api/auth/logout')).toHaveLength(1)

    held.release()
    await expectOnLoginPage()
    expect(api.requests('POST', '/api/auth/logout')).toHaveLength(1)
  })

  it.each([
    { case: 'the server returns an error', fail: (api: ReturnType<typeof installFakeEventsApi>) => api.respondOnce('POST', 500, { error: 'Internal server error' }, '/api/auth/logout') },
    { case: 'the network is down', fail: (api: ReturnType<typeof installFakeEventsApi>) => api.fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch')) },
  ])('still logs out in the browser when $case', async ({ fail }) => {
    const api = installFakeEventsApi([rockNight])
    signInAs()
    const user = userEvent.setup()
    visit('/dashboard')
    const logOutButton = await screen.findByRole('button', { name: /log out/i })
    fail(api)

    await user.click(logOutButton)

    await expectOnLoginPage()
    expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull()
  })

  it('keeps protected pages closed after logging out', async () => {
    installFakeEventsApi([rockNight])
    signInAs()
    const user = userEvent.setup()
    const { unmount } = visit('/dashboard')
    await user.click(await screen.findByRole('button', { name: /log out/i }))
    await expectOnLoginPage()
    unmount()

    visit('/bookings')

    await expectOnLoginPage()
  })

  it('does not send the user back to the page they logged out from when they log in again', async () => {
    installFakeEventsApi([rockNight])
    signInAs()
    const user = userEvent.setup()
    visit('/bookings')
    await screen.findByRole('heading', { name: /my bookings/i })

    await user.click(screen.getByRole('button', { name: /log out/i }))

    await expectOnLoginPage()
    // Logging out is deliberate, so there is no remembered "from" page and no stale redirect.
    expect(window.history.state?.usr?.from).toBeUndefined()
  })

  it('logs this tab out when another tab logs out', async () => {
    installFakeEventsApi([rockNight])
    signInAs()
    visit('/dashboard')
    await screen.findByRole('heading', { name: /dashboard/i })

    // Another tab clears the session; the browser fires a storage event in this tab.
    act(() => {
      localStorage.removeItem(SESSION_STORAGE_KEY)
      window.dispatchEvent(new StorageEvent('storage', { key: SESSION_STORAGE_KEY }))
    })

    await expectOnLoginPage()
  })

  it('is not shown to a signed-out visitor', async () => {
    installFakeEventsApi([rockNight])

    visit('/login')

    await expectOnLoginPage()
    expect(screen.queryByRole('button', { name: /log out/i })).not.toBeInTheDocument()
  })
})

describe('Shared header on signed-in pages', () => {
  it('shows the signed-in user and links to their pages', async () => {
    installFakeEventsApi([rockNight])
    signInAs()
    visit('/bookings')

    const banner = await screen.findByRole('banner')
    expect(banner).toHaveTextContent(/asha patel/i)
    expect(screen.getByRole('link', { name: /^dashboard$/i })).toHaveAttribute('href', '/dashboard')
    expect(screen.getByRole('link', { name: /my bookings/i })).toHaveAttribute('href', '/bookings')
    expect(screen.queryByRole('link', { name: /manage events/i })).not.toBeInTheDocument()
  })

  it('adds a manage-events link for admins', async () => {
    installFakeEventsApi([rockNight])
    signInAs('admin')
    visit('/dashboard')

    await screen.findByRole('banner')
    expect(screen.getByRole('link', { name: /manage events/i })).toHaveAttribute('href', '/admin/events')
  })
})
