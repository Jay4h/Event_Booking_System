import { Times } from '@primeicons/react/times'
import { Button } from '@primereact/ui/button'
import { Dialog, type DialogRootChangeEvent } from '@primereact/ui/dialog'
import { useEffect, useId, useState, type ReactNode } from 'react'
import { useMediaQuery } from '../../hooks/useMediaQuery'

interface ModalProps {
  title: string
  /** Optional line under the title. */
  description?: ReactNode
  onClose: () => void
  children: ReactNode
  /** 'alertdialog' for destructive confirmations. */
  role?: 'dialog' | 'alertdialog'
  /** Show the × close button (dialogs have it; confirmations rely on their buttons). Escape works either way. */
  showClose?: boolean
  size?: 'sm' | 'md' | 'lg'
}

const WIDTH = { sm: '28rem', md: '32rem', lg: '42rem' }

/**
 * Modal on PrimeReact's Dialog with the default theme: focus trap, Escape, scroll lock and
 * aria-modal come from PrimeReact. Centred on desktop, a bottom sheet on phones.
 * Initial focus goes to the element marked `data-autofocus`; focus returns to the opener on close.
 *
 * Callers mount it to open it and unmount it to close it.
 */
export function Modal({ title, description, onClose, children, role = 'dialog', showClose = true, size = 'md' }: ModalProps) {
  const titleId = useId()
  const descriptionId = useId()
  const isPhone = useMediaQuery('(max-width: 639px)')
  // Whatever had focus when the dialog mounted (the opener), captured once.
  const [opener] = useState(() => (typeof document === 'undefined' ? null : document.activeElement))

  // Callers unmount the dialog rather than animating it closed, so return focus here.
  useEffect(() => {
    return () => {
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus()
    }
  }, [opener])

  return (
    <Dialog.Root
      open
      modal
      dismissable={role === 'dialog'}
      closeOnEscape
      blockScroll
      onOpenChange={(event: DialogRootChangeEvent) => {
        if (!event.value) onClose()
      }}
      position={isPhone ? 'bottom' : 'center'}
    >
      <Dialog.Portal>
        <Dialog.Backdrop />
        {/* The theme pads the positioner by 32px; on phones the sheet goes edge to edge instead. */}
        <Dialog.Positioner className="max-sm:p-0">
          <Dialog.Popup
            role={role}
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={description ? descriptionId : undefined}
            className="w-full max-sm:max-h-[92dvh] max-sm:rounded-b-none"
            style={{ maxWidth: isPhone ? '100%' : WIDTH[size] }}
          >
            <Dialog.Header>
              <div className="flex min-w-0 flex-col gap-0.5">
                <Dialog.Title id={titleId}>{title}</Dialog.Title>
                {description && (
                  <p id={descriptionId} className="text-sm text-ink-secondary">
                    {description}
                  </p>
                )}
              </div>
              {showClose && (
                <Dialog.HeaderActions>
                  <Dialog.Close as={Button} iconOnly rounded variant="text" severity="secondary" size="small" aria-label="Close">
                    <Times />
                  </Dialog.Close>
                </Dialog.HeaderActions>
              )}
            </Dialog.Header>
            <Dialog.Content>{children}</Dialog.Content>
          </Dialog.Popup>
        </Dialog.Positioner>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
