import { InputText } from '@primereact/ui/inputtext'
import { useId, useState, type ComponentPropsWithRef } from 'react'
import { Icon } from './Icon'

interface TextFieldProps extends Omit<ComponentPropsWithRef<'input'>, 'id' | 'className' | 'value' | 'size'> {
  label: string
  /** Controlled text value (PrimeReact InputText takes strings only). */
  value?: string
  /** Validation message. When set, the input is marked invalid and describes itself with it. */
  error?: string
  /** Helper text shown under the field when there is no error. */
  hint?: string
}

/**
 * Labelled PrimeReact InputText with a visible label, 44px height, brand focus ring and an
 * accessible error or hint right under the field (never only in a toast).
 */
export function TextField({ label, error, hint, ...inputProps }: TextFieldProps) {
  const id = useId()
  const messageId = `${id}-message`
  const message = error ?? hint

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      <InputText
        id={id}
        size="small"
        fluid
        invalid={Boolean(error)}
        aria-invalid={error ? true : undefined}
        aria-describedby={message ? messageId : undefined}
        {...inputProps}
      />
      {message && (
        <p id={messageId} className={error ? 'field-error' : 'field-hint'}>
          {message}
        </p>
      )}
    </div>
  )
}

type PasswordFieldProps = Omit<TextFieldProps, 'type'>

/** Password input with a labelled show/hide toggle (aria-pressed), as in the reference. */
export function PasswordField({ label, error, hint, ...inputProps }: PasswordFieldProps) {
  const id = useId()
  const messageId = `${id}-message`
  const message = error ?? hint
  const [visible, setVisible] = useState(false)

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      <div className="relative">
        <InputText
          id={id}
          size="small"
          fluid
          type={visible ? 'text' : 'password'}
          invalid={Boolean(error)}
          aria-invalid={error ? true : undefined}
          aria-describedby={message ? messageId : undefined}
          className="pr-11"
          {...inputProps}
        />
        <button
          type="button"
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          onClick={() => setVisible((current) => !current)}
          className="absolute top-1/2 right-1 inline-flex size-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-ink-secondary hover:text-ink"
        >
          <Icon name={visible ? 'eyeOff' : 'eye'} size={18} />
        </button>
      </div>
      {message && (
        <p id={messageId} className={error ? 'field-error' : 'field-hint'}>
          {message}
        </p>
      )}
    </div>
  )
}
