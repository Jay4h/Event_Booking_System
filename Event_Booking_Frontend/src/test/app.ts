import { createElement } from 'react'
import { render, screen, waitFor, within } from '@testing-library/react'
import type userEvent from '@testing-library/user-event'
import App from '../App'
import type { ApiEvent } from './fakeEventsApi'
import { fakeJwt } from './fakeJwt'

export const SESSION_STORAGE_KEY = 'eventBooking.session'

export type User = ReturnType<typeof userEvent.setup>

/** The search page's main heading. */
export const EVENTS_HEADING = /^search events$/i

/** The landing page's hero heading. */
export const LANDING_HEADING = /find something happening/i

export const rockNight: ApiEvent = {
  id: 'evt-rock',
  code: 'ROCK-2030-01',
  name: 'Rock Night',
  venue: 'City Arena',
  category: 'Concert',
  startsAt: '2030-06-15T19:30:00.000Z',
  price: 499,
  seatsAvailable: 200,
}

export const jazzEvening: ApiEvent = {
  id: 'evt-jazz',
  code: 'JAZZ-2030-02',
  name: 'Jazz Evening',
  venue: 'Blue Note Hall',
  category: 'Concert',
  startsAt: '2030-07-01T20:00:00.000Z',
  price: 899,
  seatsAvailable: 80,
}

export const soldOutShow: ApiEvent = {
  id: 'evt-sold',
  code: 'SOLD-2030-09',
  name: 'Sold Out Show',
  venue: 'Tiny Club',
  category: 'Theatre',
  startsAt: '2030-08-01T21:00:00.000Z',
  price: 300,
  seatsAvailable: 0,
}

/** Stores a signed-in session for the given role and returns its token. */
export function signInAs(role: 'user' | 'admin' = 'user'): string {
  const token = fakeJwt(60 * 60, role)
  const user = {
    id: '64b7f0c2a1b2c3d4e5f60718',
    name: role === 'admin' ? 'Ada Admin' : 'Asha Patel',
    email: `${role}@example.com`,
    role,
  }
  localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({ token, user }))
  return token
}

export function visit(path: string) {
  window.history.pushState(null, '', path)
  return render(createElement(App))
}

export async function findEventsPage() {
  return screen.findByRole('heading', { level: 1, name: EVENTS_HEADING })
}

export async function findLandingPage() {
  return screen.findByRole('heading', { level: 1, name: LANDING_HEADING })
}

/** The results list item whose title heading has exactly this name. */
export async function cardFor(name: string): Promise<HTMLElement> {
  const list = await screen.findByRole('list', { name: /^events$/i })
  const heading = await within(list).findByRole('heading', { name })
  return heading.closest('li') as HTMLElement
}

/** Opens the account menu in the header and returns it. */
export async function openAccountMenu(user: User): Promise<HTMLElement> {
  await user.click(await screen.findByRole('button', { name: /account menu/i }))
  return screen.findByRole('menu')
}

/** The open modal dialog (role dialog or alertdialog), optionally matched by its accessible name. */
export async function findDialog(name?: RegExp): Promise<HTMLElement> {
  return waitFor(() => {
    const options = name ? { name } : undefined
    const dialogs = [...screen.queryAllByRole('dialog', options), ...screen.queryAllByRole('alertdialog', options)]
    if (dialogs.length !== 1) throw new Error(`Expected one open dialog${name ? ` named ${name}` : ''}, found ${dialogs.length}`)
    return dialogs[0]
  })
}

export function queryDialogs(): HTMLElement[] {
  return [...screen.queryAllByRole('dialog'), ...screen.queryAllByRole('alertdialog')]
}

export const wait = (ms = 50) => new Promise((resolve) => setTimeout(resolve, ms))

/** The newest PrimeReact toast (role alert, in the bottom-left toaster region). */
export async function findToast(): Promise<HTMLElement> {
  return waitFor(() => {
    const toast = document.querySelector<HTMLElement>('[data-scope="toast"][data-part="root"]')
    if (!toast) throw new Error('No toast shown')
    return toast
  })
}
