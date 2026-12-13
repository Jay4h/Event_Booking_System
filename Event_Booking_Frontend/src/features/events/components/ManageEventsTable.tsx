import { Pencil } from '@primeicons/react/pencil'
import { PlusCircle } from '@primeicons/react/plus-circle'
import { SortAmountDown } from '@primeicons/react/sort-amount-down'
import { SortAmountUpAlt } from '@primeicons/react/sort-amount-up-alt'
import { Trash } from '@primeicons/react/trash'
import { Button } from '@primereact/ui/button'
import { DataTable } from '@primereact/ui/datatable'
import { categoryIcon } from '../../../components/ui/categoryIcon'
import { MediaPlaceholder } from '../../../components/ui/StatePanel'
import { formatEventDateTime, formatMoney } from '../../../lib/format'
import type { EventItem } from '../types'

interface ManageEventsTableProps {
  /** Already filtered, soonest first. Sorting a column re-orders these rows only; it never refetches. */
  events: EventItem[]
  onEdit: (event: EventItem) => void
  onAddSeats: (event: EventItem) => void
  onDelete: (event: EventItem) => void
}

/** A sortable header: PrimeReact handles the click, keyboard and sort state; the arrows show direction. */
function SortableHeader({ field, label, align = 'left' }: { field: keyof EventItem; label: string; align?: 'left' | 'right' }) {
  return (
    <DataTable.THeadCell className={align === 'right' ? 'text-right' : undefined}>
      <DataTable.Sort field={field} aria-label={`Sort by ${label.toLowerCase()}`}>
        {label}
        <DataTable.SortIndicator match="asc">
          <SortAmountUpAlt aria-hidden="true" />
        </DataTable.SortIndicator>
        <DataTable.SortIndicator match="desc">
          <SortAmountDown aria-hidden="true" />
        </DataTable.SortIndicator>
      </DataTable.Sort>
    </DataTable.THeadCell>
  )
}

/**
 * Admin events table on PrimeReact's DataTable (default theme, size small). Date, price and seats
 * sort from their headers; a third click clears the sort, back to soonest first.
 */
export function ManageEventsTable({ events, onEdit, onAddSeats, onDelete }: ManageEventsTableProps) {
  return (
    <DataTable.Root data={events} dataKey="id" size="small" removableSort>
      <DataTable.TableContainer>
        <DataTable.Table aria-label="Events" style={{ minWidth: '960px' }}>
          <DataTable.THead>
            <DataTable.THeadRow>
              <DataTable.THeadCell>Event</DataTable.THeadCell>
              <DataTable.THeadCell>Code</DataTable.THeadCell>
              <SortableHeader field="startsAt" label="Date and time" />
              <SortableHeader field="price" label="Price" align="right" />
              <SortableHeader field="seatsAvailable" label="Seats left" align="right" />
              <DataTable.THeadCell className="text-right">Actions</DataTable.THeadCell>
            </DataTable.THeadRow>
          </DataTable.THead>
          <DataTable.TBody>
            {({ item }: { item: EventItem }) => {
              const soldOut = item.seatsAvailable === 0
              return (
                <DataTable.Row>
                  <DataTable.Cell>
                    <div className="flex items-center gap-3">
                      {item.image ? (
                        <img src={item.image} alt="" className="h-9 w-16 shrink-0 rounded-md bg-media object-cover" />
                      ) : (
                        <MediaPlaceholder icon={categoryIcon(item.category)} className="h-9 w-16 shrink-0 rounded-md [&_svg]:size-4" />
                      )}
                      <div className="min-w-0">
                        <div className="font-semibold">{item.name}</div>
                        <div className="text-[13px] text-ink-secondary">
                          {item.category} · {item.venue}
                        </div>
                      </div>
                    </div>
                  </DataTable.Cell>
                  <DataTable.Cell className="font-mono text-[13px]">{item.code}</DataTable.Cell>
                  <DataTable.Cell>{formatEventDateTime(item.startsAt)}</DataTable.Cell>
                  <DataTable.Cell className="text-right">
                    {item.price === 0 ? <span className="badge badge-free">FREE</span> : formatMoney(item.price)}
                  </DataTable.Cell>
                  <DataTable.Cell className="text-right font-semibold">
                    {soldOut ? <span className="badge badge-sold-out">Sold out</span> : item.seatsAvailable}
                  </DataTable.Cell>
                  <DataTable.Cell>
                    <div className="flex justify-end gap-1">
                      <Button type="button" size="small" variant="text" severity="secondary" iconOnly aria-label={`Edit ${item.name}`} title="Edit" onClick={() => onEdit(item)}>
                        <Pencil aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        size="small"
                        variant={soldOut ? 'outlined' : 'text'}
                        severity={soldOut ? undefined : 'secondary'}
                        iconOnly
                        aria-label={`Add seats to ${item.name}`}
                        title="Add seats"
                        onClick={() => onAddSeats(item)}
                      >
                        <PlusCircle aria-hidden="true" />
                      </Button>
                      <Button type="button" size="small" variant="text" severity="danger" iconOnly aria-label={`Delete ${item.name}`} title="Delete" onClick={() => onDelete(item)}>
                        <Trash aria-hidden="true" />
                      </Button>
                    </div>
                  </DataTable.Cell>
                </DataTable.Row>
              )
            }}
          </DataTable.TBody>
        </DataTable.Table>
      </DataTable.TableContainer>
    </DataTable.Root>
  )
}
