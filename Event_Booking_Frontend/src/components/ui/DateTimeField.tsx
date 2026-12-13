import { Calendar } from '@primeicons/react/calendar'
import { ChevronDown } from '@primeicons/react/chevron-down'
import { ChevronLeft } from '@primeicons/react/chevron-left'
import { ChevronRight } from '@primeicons/react/chevron-right'
import { ChevronUp } from '@primeicons/react/chevron-up'
import { Button } from '@primereact/ui/button'
import { DatePicker, type DatePickerRootValueChangeEvent } from '@primereact/ui/datepicker'
import { IconField } from '@primereact/ui/iconfield'
import { InputText } from '@primereact/ui/inputtext'
import { useId, useMemo, type ChangeEvent, type RefObject } from 'react'
import { toLocalDateTimeInput } from '../../features/events/eventForm'

interface DateTimeFieldProps {
  label: string
  /** Local YYYY-MM-DDTHH:mm string, or '' when empty. */
  value: string
  minDate?: Date
  error?: string
  inputRef?: RefObject<HTMLInputElement | null>
  onChange: (value: string) => void
}

function parseInputDateTime(text: string): string | null {
  const match = text.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2})$/)
  if (!match) return null
  const [, dd, mm, yyyy, hh, min] = match
  const date = new Date(Number(yyyy), Number(mm) - 1, Number(dd), Number(hh), Number(min))
  if (Number.isNaN(date.getTime())) return null
  return `${yyyy}-${mm}-${dd}T${hh}:${min}`
}

/**
 * Labelled PrimeReact DatePicker with 24-hour time selection, matching TextField's height and error layout.
 */
export function DateTimeField({ label, value, minDate, error, inputRef, onChange }: DateTimeFieldProps) {
  const id = useId()
  const messageId = `${id}-message`

  const dateValue = useMemo(() => {
    if (!value) return null
    const parsed = new Date(value)
    return Number.isNaN(parsed.getTime()) ? null : parsed
  }, [value])

  function handleValueChange(event: DatePickerRootValueChangeEvent) {
    const next = event.value instanceof Date ? event.value : null
    onChange(next ? toLocalDateTimeInput(next.toISOString()) : '')
  }

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      <DatePicker.Root
        value={dateValue}
        showTime
        hourFormat="24"
        dateFormat="dd/mm/yy"
        minDate={minDate}
        onValueChange={handleValueChange}
        className="w-full"
      >
        <IconField.Root className="w-full">
          <DatePicker.Input
            ref={inputRef}
            id={id}
            as={InputText}
            size="small"
            fluid
            invalid={Boolean(error)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? messageId : undefined}
            placeholder="dd/mm/yyyy --:--"
            className="w-full"
            onChange={(event: ChangeEvent<HTMLInputElement>) => {
              const parsed = parseInputDateTime(event.target.value)
              if (parsed) onChange(parsed)
            }}
          />
          <IconField.Inset>
            <Calendar aria-hidden="true" />
          </IconField.Inset>
        </IconField.Root>
        <DatePicker.Portal>
          <DatePicker.Positioner align="start" className="z-50">
            <DatePicker.Popup>
              <DatePicker.Body>
                <DatePicker.Panel>
                  <DatePicker.Calendar>
                    <DatePicker.Header>
                      <DatePicker.Prev as={Button} iconOnly variant="text" rounded severity="secondary" size="small" aria-label="Previous month">
                        <ChevronLeft />
                      </DatePicker.Prev>
                      <DatePicker.Title>
                        <DatePicker.SelectMonth />
                        <DatePicker.SelectYear />
                        <DatePicker.Decade />
                      </DatePicker.Title>
                      <DatePicker.Next as={Button} iconOnly variant="text" rounded severity="secondary" size="small" aria-label="Next month">
                        <ChevronRight />
                      </DatePicker.Next>
                    </DatePicker.Header>
                    <DatePicker.Table>
                      <DatePicker.TableHead />
                      <DatePicker.TableBody />
                      <DatePicker.TableBody view="month" />
                      <DatePicker.TableBody view="year" />
                    </DatePicker.Table>
                  </DatePicker.Calendar>
                </DatePicker.Panel>
              </DatePicker.Body>
              <DatePicker.Time>
                <DatePicker.Picker type="hour">
                  <DatePicker.Increment as={Button} iconOnly variant="text" rounded severity="secondary" size="small" aria-label="Increment hour">
                    <ChevronUp />
                  </DatePicker.Increment>
                  <DatePicker.Hour />
                  <DatePicker.Decrement as={Button} iconOnly variant="text" rounded severity="secondary" size="small" aria-label="Decrement hour">
                    <ChevronDown />
                  </DatePicker.Decrement>
                </DatePicker.Picker>
                <DatePicker.Separator />
                <DatePicker.Picker type="minute">
                  <DatePicker.Increment as={Button} iconOnly variant="text" rounded severity="secondary" size="small" aria-label="Increment minute">
                    <ChevronUp />
                  </DatePicker.Increment>
                  <DatePicker.Minute />
                  <DatePicker.Decrement as={Button} iconOnly variant="text" rounded severity="secondary" size="small" aria-label="Decrement minute">
                    <ChevronDown />
                  </DatePicker.Decrement>
                </DatePicker.Picker>
              </DatePicker.Time>
            </DatePicker.Popup>
          </DatePicker.Positioner>
        </DatePicker.Portal>
      </DatePicker.Root>
      {error && (
        <p id={messageId} className="field-error">
          {error}
        </p>
      )}
    </div>
  )
}
