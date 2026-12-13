import { Check } from '@primeicons/react/check'
import { ExclamationTriangle } from '@primeicons/react/exclamation-triangle'
import { InfoCircle } from '@primeicons/react/info-circle'
import { Times } from '@primeicons/react/times'
import { Button } from '@primereact/ui/button'
import { Toast } from '@primereact/ui/toast'
import { Toaster, type ToasterRegionInstance } from '@primereact/ui/toaster'

/**
 * The app's one toast region: PrimeReact's Toaster with its default theme styling, bottom-left.
 * Show a toast from anywhere with `toast.success({ title, description })` from '@primereact/ui/toaster'.
 * Only announce an action after the API has confirmed it.
 */
export function AppToaster() {
  return (
    <Toaster.Root position="bottom-left">
      <Toaster.Portal>
        <Toaster.Region>
          {({ toaster }: ToasterRegionInstance) =>
            toaster?.toasts?.map((item) => (
              <Toast.Root key={item.id} toast={item}>
                <Toast.Content>
                  <Toast.Icon match="success">
                    <Check />
                  </Toast.Icon>
                  <Toast.Icon match="info">
                    <InfoCircle />
                  </Toast.Icon>
                  <Toast.Icon match="warn">
                    <ExclamationTriangle />
                  </Toast.Icon>
                  <Toast.Icon match="error">
                    <Times />
                  </Toast.Icon>
                  <Toast.Message>
                    <Toast.Title />
                    <Toast.Description />
                    <Toast.Action as={Button} size="small" />
                  </Toast.Message>
                  <Toast.Close aria-label="Dismiss">
                    <Times />
                  </Toast.Close>
                </Toast.Content>
              </Toast.Root>
            ))
          }
        </Toaster.Region>
      </Toaster.Portal>
    </Toaster.Root>
  )
}
