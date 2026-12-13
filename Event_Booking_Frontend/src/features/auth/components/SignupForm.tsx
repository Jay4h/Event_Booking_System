import { useRef, useState, type FormEvent } from 'react'
import { FormAlert } from '../../../components/ui/FormAlert'
import { TextField } from '../../../components/ui/TextField'
import { useSingleFlight } from '../../../hooks/useSingleFlight'
import { getErrorMessage } from '../../../lib/apiClient'
import { register, type SignupDetails } from '../authApi'
import type { AuthUser } from '../types'
import { MIN_PASSWORD_LENGTH, hasErrors, validateSignup, type FieldErrors } from '../validation'

interface SignupFormProps {
  onSuccess: (user: AuthUser) => void
}

type Field = keyof SignupDetails

const FIELD_ORDER: readonly Field[] = ['name', 'email', 'password']

export function SignupForm({ onSuccess }: SignupFormProps) {
  const [values, setValues] = useState<SignupDetails>({ name: '', email: '', password: '' })
  const [errors, setErrors] = useState<FieldErrors<SignupDetails>>({})
  const inputRefs = {
    name: useRef<HTMLInputElement>(null),
    email: useRef<HTMLInputElement>(null),
    password: useRef<HTMLInputElement>(null),
  }

  const [formError, setFormError] = useState<string | null>(null)

  // Only one signup request at a time, however often the form is submitted.
  const { run: submitSignup, isPending } = useSingleFlight(async (details: SignupDetails) => {
    setFormError(null)
    let user: AuthUser
    try {
      user = await register(details)
    } catch (error) {
      // Keep the user on the form with their input, so they can fix it and retry.
      setFormError(getErrorMessage(error))
      return
    }
    onSuccess(user)
  })

  function updateField(field: Field, value: string) {
    setValues((current) => ({ ...current, [field]: value }))
    // Clear a field's error as soon as the user edits it.
    setErrors((current) => (current[field] ? { ...current, [field]: undefined } : current))
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const validationErrors = validateSignup(values)
    if (hasErrors(validationErrors)) {
      setErrors(validationErrors)
      const firstInvalid = FIELD_ORDER.find((field) => validationErrors[field])
      if (firstInvalid) inputRefs[firstInvalid].current?.focus()
      return
    }

    void submitSignup({ name: values.name.trim(), email: values.email.trim(), password: values.password })
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="space-y-5">
      <FormAlert message={formError} />
      <TextField
        ref={inputRefs.name}
        label="Name"
        type="text"
        name="name"
        autoComplete="name"
        value={values.name}
        error={errors.name}
        onChange={(event) => updateField('name', event.target.value)}
      />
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
        autoComplete="new-password"
        minLength={MIN_PASSWORD_LENGTH}
        value={values.password}
        error={errors.password}
        onChange={(event) => updateField('password', event.target.value)}
      />
      <button
        type="submit"
        aria-busy={isPending}
        className="h-11 w-full rounded-md bg-primary px-4 font-medium text-on-primary hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus aria-busy:cursor-progress"
      >
        {isPending ? 'Creating account…' : 'Create account'}
      </button>
    </form>
  )
}
