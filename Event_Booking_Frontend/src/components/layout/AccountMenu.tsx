import { ChevronDown } from '@primeicons/react/chevron-down'
import { SignOut } from '@primeicons/react/sign-out'
import { Button } from '@primereact/ui/button'
import { Menu } from '@primereact/ui/menu'
import { useAuth } from '../../features/auth/useAuth'
import { useLogout } from '../../features/auth/useLogout'
import { initials } from '../../lib/format'

/**
 * Avatar button with a PrimeReact popup menu: who is signed in, and Log out
 * (reference: header account menu). PrimeReact supplies the menu keyboard model and
 * closes on Escape or an outside click, returning focus to the button.
 */
export function AccountMenu() {
  const { session } = useAuth()
  const { run: handleLogout, isPending } = useLogout()

  if (!session) return null
  const { name, email } = session.user

  return (
    <Menu.Root>
      <Menu.Trigger as={Button} size="small" variant="text" severity="secondary" aria-label="Account menu" className="gap-1.5 rounded-none pl-1">
        <span aria-hidden="true" className="flex size-7 items-center justify-center rounded-full bg-brand-subtle text-xs font-bold text-brand-hover">
          {initials(name)}
        </span>
        <ChevronDown aria-hidden="true" />
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={6} align="end">
          <Menu.Popup aria-label="Account" className="w-64">
            <Menu.List>
              <Menu.Group>
                <Menu.Label>
                  <span className="block truncate font-semibold text-ink">{name}</span>
                  <span className="block truncate text-[13px] font-normal">{email}</span>
                </Menu.Label>
              </Menu.Group>
              <Menu.Separator />
              <Menu.Item aria-busy={isPending} onSelect={() => void handleLogout()}>
                <SignOut aria-hidden="true" />
                {isPending ? 'Logging out…' : 'Log out'}
              </Menu.Item>
            </Menu.List>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>
  )
}
