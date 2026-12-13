import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { findEventsPage, findLandingPage, jazzEvening, rockNight, signInAs, soldOutShow, visit } from '../test/app'
import { installFakeEventsApi, type ApiEvent } from '../test/fakeEventsApi'

afterEach(() => {
  vi.unstubAllGlobals()
})

const theatreNight: ApiEvent = { ...rockNight, id: 'evt-play', code: 'PLAY-1', name: 'Glass Room', category: 'Theatre', startsAt: '2030-09-01T19:00:00.000Z' }
const summit: ApiEvent = { ...rockNight, id: 'evt-summit', code: 'SUM-1', name: 'Builders Summit', category: 'Conference', startsAt: '2030-10-01T09:00:00.000Z' }
const ROCK_IMAGE = 'https://images.example.test/rock-night.jpg'
const EVENTS = [summit, theatreNight, soldOutShow, jazzEvening, { ...rockNight, image: ROCK_IMAGE }]

async function openLanding(events: ApiEvent[] = EVENTS) {
  const api = installFakeEventsApi(events)
  signInAs('user')
  const user = userEvent.setup()
  visit('/')
  await findLandingPage()
  return { api, user }
}

describe('Landing page', () => {
  it('is the home page, with one search box that opens the search page with the query', async () => {
    const { user } = await openLanding()

    expect(screen.getAllByRole('searchbox')).toHaveLength(1)
    await user.type(screen.getByRole('searchbox', { name: /search events/i }), 'jazz{Enter}')

    await findEventsPage()
    expect(window.location.pathname).toBe('/events')
    expect(new URLSearchParams(window.location.search).get('q')).toBe('jazz')
  })

  it('loads only a small first page of upcoming events, never the whole catalogue', async () => {
    const { api } = await openLanding()

    await screen.findByRole('region', { name: /^up next$/i })
    expect(api.requests('GET', '/api/events')).toHaveLength(0)
    for (const request of api.requests('GET', '/api/events/search')) {
      expect(Number(request.params.get('limit'))).toBeLessThanOrEqual(12)
    }
  })

  it('features the next four events and links to the full list', async () => {
    await openLanding()

    const featured = await screen.findByRole('list', { name: /featured events/i })
    await waitFor(() =>
      expect(within(featured).getAllByRole('heading').map((heading) => heading.textContent)).toEqual([
        'Rock Night',
        'Jazz Evening',
        'Sold Out Show',
        'Glass Room',
      ]),
    )
    expect(screen.getByRole('link', { name: /see all events/i })).toHaveAttribute('href', '/events')
  })

  it('explains how it works in three steps', async () => {
    await openLanding()

    const steps = screen.getByRole('region', { name: /how it works/i })
    expect(within(steps).getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual([
      'Find an event',
      'Book your seats',
      'Manage your tickets',
    ])
  })

  it('previews the app on phone screens, described for screen readers', async () => {
    await openLanding()

    const mockup = await screen.findByRole('img', { name: /app on a phone/i })
    // Real screenshots of the app at phone size, not a hand-drawn imitation.
    const screens = [...mockup.querySelectorAll('img')].map((image) => image.getAttribute('src') ?? '')
    expect(screens).toHaveLength(2)
    expect(screens[0]).toMatch(/mobile-search/)
    expect(screens[1]).toMatch(/mobile-booking/)
    // The phones are a picture: their fake controls are hidden from assistive technology and the keyboard.
    expect(within(mockup).queryByRole('button')).not.toBeInTheDocument()
    expect(within(mockup).queryByRole('link')).not.toBeInTheDocument()
  })

  it('answers common questions in an accordion, one open at a time', async () => {
    const { user } = await openLanding()

    const faq = screen.getByRole('region', { name: /questions/i })
    const cancel = within(faq).getByRole('button', { name: /can i cancel/i })
    const free = within(faq).getByRole('button', { name: /free events/i })
    expect(cancel).toHaveAttribute('aria-expanded', 'false')

    await user.click(cancel)
    expect(cancel).toHaveAttribute('aria-expanded', 'true')
    expect(within(faq).getByText(/until the event starts/i)).toBeVisible()

    await user.click(free)
    expect(free).toHaveAttribute('aria-expanded', 'true')
    expect(cancel).toHaveAttribute('aria-expanded', 'false')
  })
})

describe('Navigation and footer', () => {
  it('links Home, Search events and My bookings in the header', async () => {
    await openLanding()
    const nav = screen.getByRole('navigation', { name: /^main$/i })

    expect(within(nav).getByRole('link', { name: /^home$/i })).toHaveAttribute('href', '/')
    expect(within(nav).getByRole('link', { name: /^search events$/i })).toHaveAttribute('href', '/events')
    expect(within(nav).getByRole('link', { name: /^my bookings$/i })).toHaveAttribute('href', '/bookings')
  })

  it('has a footer with site links and a copyright line', async () => {
    await openLanding()
    const footer = screen.getByRole('contentinfo')

    expect(within(footer).getByRole('link', { name: /^search events$/i })).toHaveAttribute('href', '/events')
    expect(within(footer).getByRole('link', { name: /^my bookings$/i })).toHaveAttribute('href', '/bookings')
    expect(within(footer).getByText(/© \d{4} incubyteEvents/i)).toBeInTheDocument()
  })
})

describe('Event details page', () => {
  it('loads just that event from the server', async () => {
    const api = installFakeEventsApi(EVENTS)
    signInAs('user')
    visit('/events/evt-jazz')

    expect(await screen.findByRole('heading', { level: 1, name: 'Jazz Evening' })).toBeInTheDocument()
    expect(api.requests('GET', '/api/events/evt-jazz')).toHaveLength(1)
    expect(api.requests('GET', '/api/events')).toHaveLength(0)
  })

  it('says so when the event does not exist', async () => {
    installFakeEventsApi(EVENTS)
    signInAs('user')
    visit('/events/missing')

    expect(await screen.findByRole('heading', { name: /event not found/i })).toBeInTheDocument()
  })
})

describe('Notifications', () => {
  it('shows PrimeReact toasts in the bottom-left corner', async () => {
    installFakeEventsApi([])
    visit('/login')

    await screen.findByRole('heading', { name: /log in/i })
    expect(document.querySelector('[data-scope="toaster"][data-part="region"]')).toHaveAttribute('data-position', 'bottom-left')
  })
})
