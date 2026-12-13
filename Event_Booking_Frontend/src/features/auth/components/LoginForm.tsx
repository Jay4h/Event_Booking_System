import { useRef, useState, type FormEvent } from 'react'
import { FormAlert } from '../../../components/ui/FormAlert'
import { TextField } from '../../../components/ui/TextField'
import { useSingleFlight } from '../../../hooks/useSingleFlight'
import { getErrorMessage } from '../../../lib/apiClient'
import { login, type LoginCredentials } from '../authApi'
import type { Session } from '../types'
import { hasErrors, validateLogin, type FieldErrors } from '../validation'

interface LoginFormProps {
  onSuccess: (session: Session) => void
  /** Pre-fills the email, e.g. right after signup. */
  initialEmail?: string
}

type Field = keyof LoginCredentials

export function LoginForm({ onSuccess, initialEmail = '' }: LoginFormProps) {
  const [values, setValues] = useState<LoginCredentials>({ email: initialEmail, password: '' })
  const [errors, setErrors] = useState<FieldErrors<LoginCredentials>>({})
  const inputRefs = { email: useRef<HTMLInputElement>(null), password: useRef<HTMLInputElement>(null) }

  const [formError, setFormError] = useState<string | null>(null)

  // Only one login request at a time, however often the form is submitted.
  const { run: submitLogin, isPending } = useSingleFlight(async (credentials: LoginCredentials) => {
    setFormError(null)
    let session: Session
    try {
      session = await login(credentials)
    } catch (error) {
      // Keep the user on the form with their input, so they can fix it and retry.
      setFormError(getErrorMessage(error))
      return
    }
    onSuccess(session)
  })

  function updateField(field: Field, value: string) {
    setValues((current) => ({ ...current, [field]: value }))
    // Clear a field's error as soon as the user edits it.
    setErrors((current) => (current[field] ? { ...current, [field]: undefined } : current))
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const validationErrors = validateLogin(values)
    if (hasErrors(validationErrors)) {
      setErrors(validationErrors)
      const firstInvalid = (['email', 'password'] as const).find((field) => validationErrors[field])
      if (firstInvalid) inputRefs[firstInvalid].current?.focus()
      return
    }

    void submitLogin({ email: values.email.trim(), password: values.password })
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="space-y-5">
      <FormAlert message={formError} />
      <TextField
        ref={inputRefs.email}
        label="Email"
        type="email"
        name="email"
        autoComplete="email"
        value={values.email}
        error={errors.email}
        onChange={(event) => updateField('email', event.target.value)}
      />
      <TextField
        ref={inputRefs.password}
        label="Password"
        type="password"
        name="password"
        autoComplete="current-password"
        value={values.password}
        error={errors.password}
        onChange={(event) => updateField('password', event.target.value)}
      />
      <button
        type="submit"
        aria-busy={isPending}
        className="h-11 w-full rounded-md bg-primary px-4 font-medium text-on-primary hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus aria-busy:cursor-progress"
      >
        {isPending ? 'Logging in…' : 'Log in'}
      </button>
    </form>
  )
}
