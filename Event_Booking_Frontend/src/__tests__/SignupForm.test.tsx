import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import App from '../App'

const details = { name: 'Asha Patel', email: 'asha@example.com', password: 'Str0ng!Passw0rd' }
const createdUser = { id: '64b7f0c2a1b2c3d4e5f60718', name: details.name, email: details.email, role: 'user' }

let fetchMock: Mock<typeof fetch>

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

/** Only the requests the signup form sends to the register endpoint. */
function registerRequests() {
  return fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/api/auth/register'))
}

function openSignupPage() {
  window.history.pushState(null, '', '/signup')
  render(<App />)
}

beforeEach(() => {
  fetchMock = vi.fn<typeof fetch>(async () => jsonResponse(201, { user: createdUser }))
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Signup form requests', () => {
  it('sends exactly one POST with the details for one valid submit, then goes to login', async () => {
    const user = userEvent.setup()
    openSignupPage()

    await user.type(screen.getByLabelText(/name/i), details.name)
    await user.type(screen.getByLabelText(/email/i), details.email)
    await user.type(screen.getByLabelText(/^password$/i), details.password)
    await user.click(screen.getByRole('button', { name: /create account/i }))

    await waitFor(() => expect(registerRequests()).toHaveLength(1))

    const [, init] = registerRequests()[0]
    expect(init?.method).toBe('POST')
    expect(new Headers(init?.headers).get('Content-Type')).toBe('application/json')
    expect(JSON.parse(String(init?.body))).toEqual(details)

    // Signup returns no token, so the new user is sent to log in.
    expect(await screen.findByRole('heading', { name: /log in/i })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/login')

    // No duplicate request arrives after the first one settles.
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(registerRequests()).toHaveLength(1)
  })

  it.each([
    { case: 'all fields empty', input: { name: '', email: '', password: '' }, invalid: ['name', 'email', 'password'] },
    { case: 'a blank name', input: { ...details, name: '   ' }, invalid: ['name'] },
    { case: 'a malformed email', input: { ...details, email: 'asha-at-example.com' }, invalid: ['email'] },
    { case: 'a password shorter than 8 characters', input: { ...details, password: 'Sh0rt!7' }, invalid: ['password'] },
  ])('sends no request and flags the field for $case', async ({ input, invalid }) => {
    const user = userEvent.setup()
    openSignupPage()

    if (input.name) await user.type(screen.getByLabelText(/name/i), input.name)
    if (input.email) await user.type(screen.getByLabelText(/email/i), input.email)
    if (input.password) await user.type(screen.getByLabelText(/^password$/i), input.password)
    await user.click(screen.getByRole('button', { name: /create account/i }))

    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(registerRequests()).toHaveLength(0)

    for (const field of ['name', 'email', 'password']) {
      // Exact labels: the show-password button is also named after the password.
      const fieldInput = screen.getByLabelText(new RegExp(`^(full )?${field}$`, 'i'))
      if (invalid.includes(field)) {
        // The error is tied to its field so screen readers announce it.
        expect(fieldInput).toHaveAttribute('aria-invalid', 'true')
        expect(fieldInput).toHaveAccessibleDescription()
      } else {
        expect(fieldInput).not.toHaveAttribute('aria-invalid', 'true')
      }
    }
  })

  it.each([
    {
      case: 'the email is already registered',
      failOnce: () =>
        fetchMock.mockResolvedValueOnce(jsonResponse(409, { error: 'An account with this email already exists' })),
      expectedMessage: /already exists/i,
    },
    {
      case: 'the network request fails',
      failOnce: () => fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch')),
      expectedMessage: /.+/,
    },
  ])('shows the error and lets the user retry when $case', async ({ failOnce, expectedMessage }) => {
    failOnce()
    const user = userEvent.setup()
    openSignupPage()
    await user.type(screen.getByLabelText(/name/i), details.name)
    await user.type(screen.getByLabelText(/email/i), details.email)
    await user.type(screen.getByLabelText(/^password$/i), details.password)

    await user.click(screen.getByRole('button', { name: /create account/i }))

    // The failure is announced, and the user stays on signup with their input kept.
    expect(await screen.findByRole('alert')).toHaveTextContent(expectedMessage)
    expect(window.location.pathname).toBe('/signup')
    expect(screen.getByLabelText(/name/i)).toHaveValue(details.name)
    expect(screen.getByLabelText(/email/i)).toHaveValue(details.email)
    expect(registerRequests()).toHaveLength(1)

    // The button is usable again and a retry sends a fresh request that succeeds.
    await user.click(screen.getByRole('button', { name: /create account/i }))

    expect(await screen.findByRole('heading', { name: /log in/i })).toBeInTheDocument()
    expect(registerRequests()).toHaveLength(2)
  })

  describe('while a signup request is pending', () => {
    let releaseResponse: () => void

    beforeEach(() => {
      // Hold every signup response open until the test releases it.
      fetchMock.mockImplementation(
        () =>
          new Promise<Response>((resolve) => {
            releaseResponse = () => resolve(jsonResponse(201, { user: createdUser }))
          }),
      )
    })

    it.each([
      {
        case: 'a double-click on the submit button',
        submit: (user: ReturnType<typeof userEvent.setup>) =>
          user.dblClick(screen.getByRole('button', { name: /create account/i })),
      },
      {
        case: 'pressing Enter three times in the password field',
        submit: (user: ReturnType<typeof userEvent.setup>) =>
          user.type(screen.getByLabelText(/^password$/i), '{Enter}{Enter}{Enter}'),
      },
    ])('sends only one POST for $case', async ({ submit }) => {
      const user = userEvent.setup()
      openSignupPage()
      await user.type(screen.getByLabelText(/name/i), details.name)
      await user.type(screen.getByLabelText(/email/i), details.email)
      await user.type(screen.getByLabelText(/^password$/i), details.password)

      await submit(user)

      await waitFor(() => expect(registerRequests()).toHaveLength(1))
      await new Promise((resolve) => setTimeout(resolve, 50))
      expect(registerRequests()).toHaveLength(1)

      releaseResponse()
      await screen.findByRole('heading', { name: /log in/i })
    })
  })
})
