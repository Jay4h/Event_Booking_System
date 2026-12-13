import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cardFor, findDialog, queryDialogs, rockNight, signInAs, visit } from '../test/app'
import { installFakeEventsApi } from '../test/fakeEventsApi'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Dialogs work with a keyboard', () => {
  async function openQuickBook() {
    installFakeEventsApi([rockNight])
    signInAs()
    const user = userEvent.setup()
    visit('/events')
    const card = await cardFor('Rock Night')
    const trigger = within(card).getByRole('button', { name: /book/i })
    await user.click(trigger)
    const dialog = await findDialog(/book tickets/i)
    return { user, trigger, dialog }
  }

  it('is a labelled modal dialog that moves focus inside when it opens', async () => {
    const { dialog } = await openQuickBook()

    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(dialog).toContainElement(document.activeElement as HTMLElement)
  })

  it('closes with Escape and returns focus to the button that opened it', async () => {
    const { user, trigger } = await openQuickBook()

    await user.keyboard('{Escape}')

    expect(queryDialogs()).toHaveLength(0)
    expect(trigger).toHaveFocus()
  })

  it('closes with its Close button', async () => {
    const { user, dialog, trigger } = await openQuickBook()

    await user.click(within(dialog).getByRole('button', { name: /^close$/i }))

    expect(queryDialogs()).toHaveLength(0)
    expect(trigger).toHaveFocus()
  })

  it('keeps Tab focus inside the dialog', async () => {
    const { user, dialog } = await openQuickBook()

    for (let step = 0; step < 12; step++) {
      await user.tab()
      expect(dialog).toContainElement(document.activeElement as HTMLElement)
    }
    for (let step = 0; step < 12; step++) {
      await user.tab({ shift: true })
      expect(dialog).toContainElement(document.activeElement as HTMLElement)
    }
  })
})

describe('Phone menu works with a keyboard', () => {
  it('closes with Escape and returns focus to the menu button', async () => {
    installFakeEventsApi([rockNight])
    signInAs()
    const user = userEvent.setup()
    visit('/events')
    await cardFor('Rock Night')
    const toggle = screen.getByRole('button', { name: /open menu/i })

    await user.click(toggle)
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('navigation', { name: /mobile/i })).toBeInTheDocument()

    await user.keyboard('{Escape}')

    expect(screen.queryByRole('navigation', { name: /mobile/i })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: /open menu/i })).toHaveFocus()
  })
})

describe('Auth screens', () => {
  it('shows the incubyteEvents logo on the login card', async () => {
    installFakeEventsApi([])

    visit('/login')

    expect(await screen.findByRole('heading', { level: 1, name: /log in/i })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /incubyteevents/i })).toBeInTheDocument()
  })

  it('lets the user show and hide the password with a labelled toggle', async () => {
    installFakeEventsApi([])
    const user = userEvent.setup()
    visit('/login')
    const password = await screen.findByLabelText(/^password$/i)
    const toggle = screen.getByRole('button', { name: /show password/i })

    expect(password).toHaveAttribute('type', 'password')
    expect(toggle).toHaveAttribute('aria-pressed', 'false')

    await user.click(toggle)

    expect(password).toHaveAttribute('type', 'text')
    expect(screen.getByRole('button', { name: /hide password/i })).toHaveAttribute('aria-pressed', 'true')
  })

  it('labels every signup field visibly', async () => {
    installFakeEventsApi([])

    visit('/signup')

    expect(await screen.findByRole('heading', { level: 1, name: /create your account/i })).toBeInTheDocument()
    for (const label of [/^full name$/i, /^email$/i, /^password$/i]) {
      expect(screen.getByLabelText(label)).toBeVisible()
    }
  })
})
