import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import App from '../App'
import { fakeJwt } from '../test/fakeJwt'

const credentials = { email: 'asha@example.com', password: 'Str0ng!Passw0rd' }
const apiUser = { id: '64b7f0c2a1b2c3d4e5f60718', name: 'Asha Patel', email: credentials.email, role: 'user' }

let fetchMock: Mock<typeof fetch>

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

/** Only the requests the login form sends to the login endpoint. */
function loginRequests() {
  return fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/api/auth/login'))
}

function openLoginPage() {
  window.history.pushState(null, '', '/login')
  render(<App />)
}

beforeEach(() => {
  fetchMock = vi.fn<typeof fetch>(async () => jsonResponse(200, { token: fakeJwt(60 * 60), user: apiUser }))
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Login form requests', () => {
  it('sends exactly one POST with the credentials for one valid submit', async () => {
    const user = userEvent.setup()
    openLoginPage()

    await user.type(screen.getByLabelText(/email/i), credentials.email)
    await user.type(screen.getByLabelText(/^password$/i), credentials.password)
    await user.click(screen.getByRole('button', { name: /log in/i }))

    await waitFor(() => expect(loginRequests()).toHaveLength(1))

    const [, init] = loginRequests()[0]
    expect(init?.method).toBe('POST')
    expect(new Headers(init?.headers).get('Content-Type')).toBe('application/json')
    expect(JSON.parse(String(init?.body))).toEqual(credentials)

    // No follow-up or duplicate login request arrives after the first one settles.
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(loginRequests()).toHaveLength(1)
  })

  it.each([
    { case: 'both fields empty', email: '', password: '', invalid: ['email', 'password'] },
    { case: 'an empty email', email: '', password: credentials.password, invalid: ['email'] },
    { case: 'a malformed email', email: 'asha-at-example.com', password: credentials.password, invalid: ['email'] },
    { case: 'an empty password', email: credentials.email, password: '', invalid: ['password'] },
  ])('sends no request and flags the field for $case', async ({ email, password, invalid }) => {
    const user = userEvent.setup()
    openLoginPage()

    if (email) await user.type(screen.getByLabelText(/email/i), email)
    if (password) await user.type(screen.getByLabelText(/^password$/i), password)
    await user.click(screen.getByRole('button', { name: /log in/i }))

    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(loginRequests()).toHaveLength(0)

    for (const field of ['email', 'password']) {
      // Exact labels: the show-password button is also named after the password.
      const input = screen.getByLabelText(new RegExp(`^(full )?${field}$`, 'i'))
      if (invalid.includes(field)) {
        // The error is tied to its field so screen readers announce it.
        expect(input).toHaveAttribute('aria-invalid', 'true')
        expect(input).toHaveAccessibleDescription()
      } else {
        expect(input).not.toHaveAttribute('aria-invalid', 'true')
      }
    }
  })

  it.each([
    {
      case: 'the server rejects the credentials',
      failOnce: () =>
        fetchMock.mockResolvedValueOnce(jsonResponse(401, { error: 'Invalid email or password' })),
      expectedMessage: /invalid email or password/i,
    },
    {
      case: 'the network request fails',
      failOnce: () => fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch')),
      expectedMessage: /.+/,
    },
  ])('shows the error and lets the user retry when $case', async ({ failOnce, expectedMessage }) => {
    failOnce()
    const user = userEvent.setup()
    openLoginPage()
    await user.type(screen.getByLabelText(/email/i), credentials.email)
    await user.type(screen.getByLabelText(/^password$/i), credentials.password)

    await user.click(screen.getByRole('button', { name: /log in/i }))

    // The failure is announced, and the user stays on the login page with their input kept.
    expect(await screen.findByRole('alert')).toHaveTextContent(expectedMessage)
    expect(window.location.pathname).toBe('/login')
    expect(screen.getByLabelText(/email/i)).toHaveValue(credentials.email)
    expect(loginRequests()).toHaveLength(1)

    // The button is usable again and a retry sends a fresh request that succeeds.
    await user.click(screen.getByRole('button', { name: /log in/i }))

    expect(await screen.findByRole('heading', { name: /find something happening/i })).toBeInTheDocument()
    expect(loginRequests()).toHaveLength(2)
  })

  describe('while a login request is pending', () => {
    let releaseResponse: () => void

    beforeEach(() => {
      // Hold every login response open until the test releases it.
      fetchMock.mockImplementation(
        () =>
          new Promise<Response>((resolve) => {
            releaseResponse = () => resolve(jsonResponse(200, { token: fakeJwt(60 * 60), user: apiUser }))
          }),
      )
    })

    async function fillValidCredentials(user: ReturnType<typeof userEvent.setup>) {
      await user.type(screen.getByLabelText(/email/i), credentials.email)
      await user.type(screen.getByLabelText(/^password$/i), credentials.password)
    }

    it.each([
      {
        case: 'a double-click on the submit button',
        submit: (user: ReturnType<typeof userEvent.setup>) =>
          user.dblClick(screen.getByRole('button', { name: /log in/i })),
      },
      {
        case: 'pressing Enter three times in the password field',
        submit: (user: ReturnType<typeof userEvent.setup>) =>
          user.type(screen.getByLabelText(/^password$/i), '{Enter}{Enter}{Enter}'),
      },
    ])('sends only one POST for $case', async ({ submit }) => {
      const user = userEvent.setup()
      openLoginPage()
      await fillValidCredentials(user)

      await submit(user)

      await waitFor(() => expect(loginRequests()).toHaveLength(1))
      await new Promise((resolve) => setTimeout(resolve, 50))
      expect(loginRequests()).toHaveLength(1)

      // The pending state is announced to assistive technology.
      expect(screen.getByRole('button', { name: /logging in/i })).toHaveAttribute('aria-busy', 'true')

      releaseResponse()
      await screen.findByRole('heading', { name: /find something happening/i })
    })
  })
})
