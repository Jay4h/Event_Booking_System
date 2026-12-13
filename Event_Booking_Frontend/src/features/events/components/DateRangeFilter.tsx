import { ChevronLeft } from '@primeicons/react/chevron-left'
import { ChevronRight } from '@primeicons/react/chevron-right'
import { Times } from '@primeicons/react/times'
import { Button } from '@primereact/ui/button'
import {
  DatePicker,
  type DatePickerOpenChangeEvent,
  type DatePickerRootProps,
  type DatePickerRootValueChangeEvent,
} from '@primereact/ui/datepicker'
import { IconField } from '@primereact/ui/iconfield'
import { InputText } from '@primereact/ui/inputtext'
import { useMemo, useState } from 'react'
import { formatDay, parseDay } from '../eventFilters'

interface DateRangeFilterProps {
  /** Local YYYY-MM-DD days from the URL; '' when unset. */
  from: string
  to: string
  onChange: (range: { from: string; to: string }) => void
  className?: string
}

/**
 * "Dates" range filter on PrimeReact's DatePicker (range mode, no typing).
 * The popup closes by itself once the end date is picked; the × clears the range.
 */
export function DateRangeFilter({ from, to, onChange, className = '' }: DateRangeFilterProps) {
  const [open, setOpen] = useState(false)
  // Only upcoming events are listed, so past days are not offered.
  const [today] = useState(() => new Date(new Date().setHours(0, 0, 0, 0)))
  const value = useMemo<DatePickerRootProps['value']>(() => {
    const start = parseDay(from)
    return start ? [start, parseDay(to)] : null
  }, [from, to])

  function handleValueChange(event: DatePickerRootValueChangeEvent) {
    const [start, end] = Array.isArray(event.value) ? event.value : [event.value, null]
    const startDate = start instanceof Date ? start : null
    const endDate = end instanceof Date ? end : null
    onChange({ from: startDate ? formatDay(startDate) : '', to: startDate && endDate ? formatDay(endDate) : '' })
    // A finished range (or a clear) closes the calendar; the first click keeps it open for the end date.
    if (!startDate || endDate) setOpen(false)
  }

  return (
    // DatePicker.Root renders no box of its own, so the width lives on this wrapper.
    <div className={className}>
    <DatePicker.Root
      value={value}
      selectionMode="range"
      manualInput={false}
      dateFormat="dd/mm/yy"
      minDate={today}
      open={open}
      onOpenChange={(event: DatePickerOpenChangeEvent) => setOpen(Boolean(event.value))}
      onValueChange={handleValueChange}
      className="w-full"
    >
      <IconField.Root className="w-full">
        {/* The theme sizes the input as the picker's flex child; inside IconField it must fill the field. */}
        <DatePicker.Input as={InputText} size="small" aria-label="Dates" placeholder="Pick dates" fluid className="w-full" />
        {value && (
          <IconField.Inset>
            <DatePicker.ClearTrigger as="button" type="button" aria-label="Clear dates" className="cursor-pointer">
              <Times />
            </DatePicker.ClearTrigger>
          </IconField.Inset>
        )}
      </IconField.Root>
      <DatePicker.Portal>
        <DatePicker.Positioner align="start">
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
          </DatePicker.Popup>
        </DatePicker.Positioner>
      </DatePicker.Portal>
    </DatePicker.Root>
    </div>
  )
}
