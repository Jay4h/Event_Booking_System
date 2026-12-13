import { act, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { findEventsPage, openAccountMenu, rockNight, SESSION_STORAGE_KEY, signInAs, visit, wait, findToast } from '../test/app'
import { installFakeEventsApi } from '../test/fakeEventsApi'

afterEach(() => {
  vi.unstubAllGlobals()
})

async function expectOnLoginPage() {
  expect(await screen.findByRole('heading', { name: /log in/i })).toBeInTheDocument()
  expect(window.location.pathname).toBe('/login')
}

async function logOutFromMenu(user: ReturnType<typeof userEvent.setup>) {
  const menu = await openAccountMenu(user)
  await user.click(within(menu).getByRole('menuitem', { name: /log out/i }))
}

describe('Account menu', () => {
  it('shows who is signed in and offers Log out', async () => {
    installFakeEventsApi([rockNight])
    signInAs()
    const user = userEvent.setup()
    visit('/events')
    await findEventsPage()

    const trigger = screen.getByRole('button', { name: /account menu/i })
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(trigger).toHaveTextContent('AP') // initials of Asha Patel

    const menu = await openAccountMenu(user)
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(menu).toHaveTextContent(/asha patel/i)
    expect(menu).toHaveTextContent(/user@example.com/i)
    expect(within(menu).getByRole('menuitem', { name: /log out/i })).toBeInTheDocument()
  })

  it('closes with Escape and returns focus to the trigger', async () => {
    installFakeEventsApi([rockNight])
    signInAs()
    const user = userEvent.setup()
    visit('/events')
    await findEventsPage()

    const menu = await openAccountMenu(user)
    // Escape reaches the menu only once PrimeReact has moved focus into it after opening.
    await waitFor(() => expect(menu).toHaveFocus())
    await user.keyboard('{Escape}')

    // The popup leaves after its short exit transition.
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument())
    await waitFor(() => expect(screen.getByRole('button', { name: /account menu/i })).toHaveFocus())
  })

  it('logs out from the keyboard: Enter opens the menu, ArrowDown and Enter choose Log out', async () => {
    const api = installFakeEventsApi([rockNight])
    signInAs()
    const user = userEvent.setup()
    visit('/events')
    await findEventsPage()

    screen.getByRole('button', { name: /account menu/i }).focus()
    await user.keyboard('{Enter}')
    // Keys go to the menu only once PrimeReact has moved focus into it after opening.
    const menu = await screen.findByRole('menu')
    await waitFor(() => expect(menu).toHaveFocus())
    await user.keyboard('{ArrowDown}{Enter}')

    await waitFor(() => expect(api.requests('POST', '/api/auth/logout')).toHaveLength(1))
    await expectOnLoginPage()
  })

  it('is not shown to a signed-out visitor', async () => {
    installFakeEventsApi([rockNight])

    visit('/login')

    await expectOnLoginPage()
    expect(screen.queryByRole('button', { name: /account menu/i })).not.toBeInTheDocument()
  })
})

describe('Logging out', () => {
  it.each([
    { page: 'the search page', path: '/events', role: 'user' as const, heading: /^search events$/i },
    { page: 'my bookings', path: '/bookings', role: 'user' as const, heading: /my bookings/i },
    { page: 'manage events', path: '/admin/events', role: 'admin' as const, heading: /manage events/i },
  ])('works from $page and returns the user to login with a notice', async ({ path, role, heading }) => {
    installFakeEventsApi([rockNight])
    signInAs(role)
    const user = userEvent.setup()
    visit(path)
    await screen.findByRole('heading', { level: 1, name: heading })

    await logOutFromMenu(user)

    await expectOnLoginPage()
    expect(await findToast()).toHaveTextContent(/logged out/i)
  })

  it('forgets the stored session', async () => {
    installFakeEventsApi([rockNight])
    signInAs()
    const user = userEvent.setup()
    visit('/events')
    await findEventsPage()

    await logOutFromMenu(user)

    await expectOnLoginPage()
    expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull()
  })

  it('revokes the token on the server with exactly one logout request', async () => {
    const api = installFakeEventsApi([rockNight])
    const token = signInAs()
    const user = userEvent.setup()
    visit('/events')
    await findEventsPage()

    await logOutFromMenu(user)

    await expectOnLoginPage()
    const logouts = api.requests('POST', '/api/auth/logout')
    expect(logouts).toHaveLength(1)
    expect(logouts[0].headers.get('Authorization')).toBe(`Bearer ${token}`)
  })

  it('sends only one logout request when Log out is double-clicked', async () => {
    const api = installFakeEventsApi([rockNight])
    signInAs()
    const user = userEvent.setup()
    visit('/events')
    await findEventsPage()
    const held = api.holdNext('POST', '/api/auth/logout')

    const menu = await openAccountMenu(user)
    await user.dblClick(within(menu).getByRole('menuitem', { name: /log out/i }))
    await wait()
    expect(api.requests('POST', '/api/auth/logout')).toHaveLength(1)

    held.release()
    await expectOnLoginPage()
    expect(api.requests('POST', '/api/auth/logout')).toHaveLength(1)
  })

  it.each([
    {
      case: 'the server returns an error',
      fail: (api: ReturnType<typeof installFakeEventsApi>) => api.respondOnce('POST', 500, { error: 'Internal server error' }, '/api/auth/logout'),
    },
    { case: 'the network is down', fail: (api: ReturnType<typeof installFakeEventsApi>) => api.fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch')) },
  ])('still logs out in the browser when $case', async ({ fail }) => {
    const api = installFakeEventsApi([rockNight])
    signInAs()
    const user = userEvent.setup()
    visit('/events')
    await findEventsPage()
    const menu = await openAccountMenu(user)
    fail(api)

    await user.click(within(menu).getByRole('menuitem', { name: /log out/i }))

    await expectOnLoginPage()
    expect(localStorage.getItem(SESSION_STORAGE_KEY)).toBeNull()
  })

  it('keeps protected pages closed after logging out', async () => {
    installFakeEventsApi([rockNight])
    signInAs()
    const user = userEvent.setup()
    const { unmount } = visit('/events')
    await findEventsPage()
    await logOutFromMenu(user)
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
    await screen.findByRole('heading', { level: 1, name: /my bookings/i })

    await logOutFromMenu(user)

    await expectOnLoginPage()
    expect(window.history.state?.usr?.from).toBeUndefined()
  })

  it('logs this tab out when another tab logs out', async () => {
    installFakeEventsApi([rockNight])
    signInAs()
    visit('/events')
    await findEventsPage()

    act(() => {
      localStorage.removeItem(SESSION_STORAGE_KEY)
      window.dispatchEvent(new StorageEvent('storage', { key: SESSION_STORAGE_KEY }))
    })

    await expectOnLoginPage()
  })
})

describe('Header navigation', () => {
  it('links the signed-in pages, marking the current one', async () => {
    installFakeEventsApi([rockNight], [])
    signInAs()
    visit('/bookings')
    await screen.findByRole('heading', { level: 1, name: /my bookings/i })

    const nav = screen.getByRole('navigation', { name: /main/i })
    expect(within(nav).getByRole('link', { name: /^search events$/i })).toHaveAttribute('href', '/events')
    expect(within(nav).getByRole('link', { name: /my bookings/i })).toHaveAttribute('aria-current', 'page')
    expect(within(nav).queryByRole('link', { name: /manage events/i })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: /incubyteevents home/i })).toHaveAttribute('href', '/')
  })

  it('adds Manage events for admins', async () => {
    installFakeEventsApi([rockNight])
    signInAs('admin')
    visit('/events')
    await findEventsPage()

    const nav = screen.getByRole('navigation', { name: /main/i })
    expect(within(nav).getByRole('link', { name: /manage events/i })).toHaveAttribute('href', '/admin/events')
  })
})
