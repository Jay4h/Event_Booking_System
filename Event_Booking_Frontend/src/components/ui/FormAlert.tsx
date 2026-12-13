import { Icon } from './Icon'

interface FormAlertProps {
  message: string | null
}

/**
 * Error shown inside a form or panel, announced by screen readers as soon as it appears.
 * Renders nothing when there is no message.
 */
export function FormAlert({ message }: FormAlertProps) {
  if (!message) return null

  return (
    <div role="alert" className="flex gap-2 rounded-lg border border-error-border bg-error-bg px-3 py-2.5 text-sm text-error-strong">
      <Icon name="alert" size={18} className="mt-px shrink-0" />
      <span>{message}</span>
    </div>
  )
}
