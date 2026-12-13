import { Button } from '@primereact/ui/button'
import type { ReactNode } from 'react'
import { useSingleFlight } from '../../hooks/useSingleFlight'
import { Modal } from './Modal'

interface ConfirmDialogProps {
  title: string
  description: ReactNode
  confirmLabel: string
  pendingLabel: string
  cancelLabel: string
  /** Runs once, however often the confirm button is pressed. The dialog closes when it settles; show errors in the caller. */
  onConfirm: () => Promise<void>
  onClose: () => void
}

/** Destructive confirmation (alertdialog). The safe choice is focused first. */
export function ConfirmDialog({ title, description, confirmLabel, pendingLabel, cancelLabel, onConfirm, onClose }: ConfirmDialogProps) {
  const { run: confirm, isPending } = useSingleFlight(async () => {
    try {
      await onConfirm()
    } catch {
      // The caller shows the error where it belongs (on the row or page); never leave it unhandled.
    } finally {
      onClose()
    }
  })

  return (
    <Modal title={title} description={description} onClose={isPending ? () => {} : onClose} role="alertdialog" showClose={false} size="sm">
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" size="small" severity="secondary" variant="outlined" data-autofocus onClick={onClose} disabled={isPending}>
          {cancelLabel}
        </Button>
        <Button type="button" size="small" severity="danger" aria-busy={isPending} onClick={() => void confirm()}>
          {isPending ? pendingLabel : confirmLabel}
        </Button>
      </div>
    </Modal>
  )
}
