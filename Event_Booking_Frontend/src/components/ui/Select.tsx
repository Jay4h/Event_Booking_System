import { ChevronDown } from '@primeicons/react/chevron-down'
import { Select as PrimeSelect, type SelectValueChangeEvent } from '@primereact/ui/select'
import { useMemo } from 'react'

export interface SelectOption {
  value: string
  label: string
}

interface SelectProps {
  id?: string
  value: string
  options: readonly SelectOption[]
  onChange: (value: string) => void
  /** Accessible name; the filters have no visible label. */
  ariaLabel: string
  className?: string
}

/** PrimeReact's Select treats '' as "nothing selected", so an option whose value is '' uses this stand-in. */
const EMPTY = '__empty__'
const toPrime = (value: string) => (value === '' ? EMPTY : value)
const fromPrime = (value: unknown) => (value === EMPTY || value === null || value === undefined ? '' : String(value))

/**
 * PrimeReact Select (default theme, size small) with a string value and an accessible name.
 * PrimeReact handles the listbox popup and its keyboard model.
 */
export function Select({ id, value, options, onChange, ariaLabel, className = '' }: SelectProps) {
  const primeOptions = useMemo(() => options.map((option) => ({ ...option, value: toPrime(option.value) })), [options])

  return (
    <PrimeSelect.Root
      value={toPrime(value)}
      options={primeOptions}
      optionLabel="label"
      optionValue="value"
      size="small"
      onValueChange={(event: SelectValueChangeEvent) => onChange(fromPrime(event.value))}
      className={className}
    >
      <PrimeSelect.Trigger id={id} aria-label={ariaLabel}>
        <PrimeSelect.Value />
        <PrimeSelect.Indicator>
          <ChevronDown />
        </PrimeSelect.Indicator>
      </PrimeSelect.Trigger>
      <PrimeSelect.Portal>
        <PrimeSelect.Positioner>
          <PrimeSelect.Popup>
            <PrimeSelect.List aria-label={ariaLabel} />
          </PrimeSelect.Popup>
        </PrimeSelect.Positioner>
      </PrimeSelect.Portal>
    </PrimeSelect.Root>
  )
}
