import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from '../App'
import { fakeJwt } from '../test/fakeJwt'

const SESSION_STORAGE_KEY = 'eventBooking.session'
const PROTECTED_PATH = '/'

const storedUser = { id: '64b7f0c2a1b2c3d4e5f60718', name: 'Asha Patel', email: 'asha@example.com', role: 'user' }

function storeSession(token: string) {
  localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify({ token, user: storedUser }))
}

function visit(path: string) {
  window.history.pushState(null, '', path)
  render(<App />)
}

async function expectRedirectedToLogin() {
  expect(await screen.findByRole('heading', { name: /log in/i })).toBeInTheDocument()
  expect(window.location.pathname).toBe('/login')
  expect(screen.queryByRole('heading', { name: /find something happening/i })).not.toBeInTheDocument()
}

describe('AuthGuard', () => {
  it('redirects a signed-out user from a protected page to login', async () => {
    visit(PROTECTED_PATH)

    await expectRedirectedToLogin()
  })

  it('renders the protected page for a signed-in user', async () => {
    storeSession(fakeJwt(60 * 60))

    visit(PROTECTED_PATH)

    expect(await screen.findByRole('heading', { name: /find something happening/i })).toBeInTheDocument()
    expect(window.location.pathname).toBe(PROTECTED_PATH)
  })

  it('treats a stored session with an expired token as signed out', async () => {
    storeSession(fakeJwt(-60))

    visit(PROTECTED_PATH)

    await expectRedirectedToLogin()
  })

  it('treats corrupt stored session data as signed out', async () => {
    localStorage.setItem(SESSION_STORAGE_KEY, '{not valid json')

    visit(PROTECTED_PATH)

    await expectRedirectedToLogin()
  })
})
