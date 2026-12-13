interface FormAlertProps {
  message: string | null
}

/**
 * Form-level error, announced by screen readers as soon as it appears.
 * Renders nothing when there is no message.
 */
export function FormAlert({ message }: FormAlertProps) {
  if (!message) return null

  return (
    <div role="alert" className="rounded-md border border-danger bg-danger-surface px-4 py-3 text-sm text-danger">
      {message}
    </div>
  )
}
