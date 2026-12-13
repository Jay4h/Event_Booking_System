import { AngleDoubleLeft } from '@primeicons/react/angle-double-left'
import { AngleDoubleRight } from '@primeicons/react/angle-double-right'
import { AngleLeft } from '@primeicons/react/angle-left'
import { AngleRight } from '@primeicons/react/angle-right'
import { EllipsisH } from '@primeicons/react/ellipsis-h'
import { Paginator, type PaginatorPagesInstance, type PaginatorRootChangeEvent } from '@primereact/ui/paginator'
import { Select } from '../../../components/ui/Select'
import { PER_PAGE_OPTIONS } from '../eventFilters'

interface ResultsPaginatorProps {
  page: number
  perPage: number
  total: number
  onPageChange: (page: number) => void
  onPerPageChange: (perPage: number) => void
}

const PER_PAGE_SELECT = PER_PAGE_OPTIONS.map((value) => ({ value: String(value), label: String(value) }))

/** PrimeReact Paginator for the server-paged results, with an events-per-page choice. */
export function ResultsPaginator({ page, perPage, total, onPageChange, onPerPageChange }: ResultsPaginatorProps) {
  const totalPages = Math.max(1, Math.ceil(total / perPage))

  return (
    <nav aria-label="Pages" className="flex flex-wrap items-center justify-center gap-x-6 gap-y-3 border-t border-divider pt-5">
      {totalPages > 1 && (
        <Paginator.Root
          total={total}
          itemsPerPage={perPage}
          page={page}
          onPageChange={(event: PaginatorRootChangeEvent) => onPageChange(event.value)}
        >
          <Paginator.Content>
            <Paginator.First aria-label="First page">
              <AngleDoubleLeft />
            </Paginator.First>
            <Paginator.Prev aria-label="Previous page">
              <AngleLeft />
            </Paginator.Prev>
            <Paginator.Pages>
              {({ paginator }: PaginatorPagesInstance) =>
                paginator?.pages.map((item, index) =>
                  item.type === 'page' ? (
                    <Paginator.Page key={index} value={item.value} aria-label={`Page ${item.value}`} />
                  ) : (
                    <Paginator.Ellipsis key={index}>
                      <EllipsisH />
                    </Paginator.Ellipsis>
                  ),
                )
              }
            </Paginator.Pages>
            <Paginator.Next aria-label="Next page">
              <AngleRight />
            </Paginator.Next>
            <Paginator.Last aria-label="Last page">
              <AngleDoubleRight />
            </Paginator.Last>
          </Paginator.Content>
        </Paginator.Root>
      )}
      <label className="flex items-center gap-2 text-sm text-ink-secondary">
        <span aria-hidden="true">Per page</span>
        <Select
          ariaLabel="Events per page"
          value={String(perPage)}
          options={PER_PAGE_SELECT}
          onChange={(value) => onPerPageChange(Number(value))}
        />
      </label>
    </nav>
  )
}
