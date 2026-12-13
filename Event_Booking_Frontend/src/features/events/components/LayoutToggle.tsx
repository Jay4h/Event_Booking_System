import { List } from '@primeicons/react/list'
import { Table } from '@primeicons/react/table'
import { ThLarge } from '@primeicons/react/th-large'
import { ToggleButton } from '@primereact/ui/togglebutton'
import { ToggleButtonGroup, type ToggleButtonGroupValueChangeEvent } from '@primereact/ui/togglebuttongroup'
import type { ResultsLayout } from '../eventFilters'

const LAYOUTS = [
  { value: 'grid', label: 'Grid view', Icon: ThLarge },
  { value: 'compact', label: 'Compact grid', Icon: Table },
  { value: 'list', label: 'List view', Icon: List },
] as const

interface LayoutToggleProps {
  value: ResultsLayout
  onChange: (layout: ResultsLayout) => void
}

/** Grid / compact grid / list switch for the results (PrimeReact ToggleButtonGroup, size small). */
export function LayoutToggle({ value, onChange }: LayoutToggleProps) {
  return (
    <ToggleButtonGroup
      role="group"
      aria-label="Layout"
      size="small"
      allowEmpty={false}
      multiple={false}
      value={value}
      onValueChange={(event: ToggleButtonGroupValueChangeEvent) => {
        const next = Array.isArray(event.value) ? event.value[0] : event.value
        if (next === 'grid' || next === 'compact' || next === 'list') onChange(next)
      }}
    >
      {LAYOUTS.map(({ value: layout, label, Icon }) => (
        <ToggleButton.Root key={layout} value={layout} aria-label={label} title={label}>
          <ToggleButton.Indicator>
            <Icon aria-hidden="true" />
          </ToggleButton.Indicator>
        </ToggleButton.Root>
      ))}
    </ToggleButtonGroup>
  )
}
