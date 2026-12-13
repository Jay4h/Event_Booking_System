import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useState, type SetStateAction } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { FormAlert } from '../components/ui/FormAlert'
import { Icon } from '../components/ui/Icon'
import { Modal } from '../components/ui/Modal'
import { Select } from '../components/ui/Select'
import { StatePanel } from '../components/ui/StatePanel'
import { useAuth } from '../features/auth/useAuth'
import { AddSeatsDialog } from '../features/events/components/AddSeatsDialog'
import { EventForm } from '../features/events/components/EventForm'
import { ManageEventsTable } from '../features/events/components/ManageEventsTable'
import { categoriesOf } from '../features/events/eventFilters'
import { eventKeys } from '../features/events/eventQueries'
import { toEventFormValues } from '../features/events/eventForm'
import { createEvent, deleteEvent, updateEvent } from '../features/events/eventsApi'
import type { EventInput, EventItem } from '../features/events/types'
import { useUpcomingEvents } from '../features/events/useUpcomingEvents'
import { getErrorMessage } from '../lib/apiClient'

function bySoonest(a: EventItem, b: EventItem) {
  return a.startsAt.localeCompare(b.startsAt)
}

type DialogState =
  | { kind: 'create' }
  | { kind: 'edit'; event: EventItem }
  | { kind: 'add-seats'; event: EventItem }
  | { kind: 'delete'; event: EventItem }
  | null

/** Admin-only page behind AdminGuard (reference: Manage events). The API still enforces admin access on every request. */
export function ManageEventsPage() {
  const { session } = useAuth()
  const token = session?.token ?? ''
  const { events, setEvents, state, reload } = useUpcomingEvents(session?.token)
  const queryClient = useQueryClient()

  /** Applies a confirmed change to the table and marks every cached search page and event as stale. */
  function changeEvents(update: SetStateAction<EventItem[]>) {
    setEvents(update)
    void queryClient.invalidateQueries({ queryKey: eventKeys.all })
  }
  const location = useLocation()
  const navigate = useNavigate()
  const openCreateOnArrival = Boolean((location.state as { openCreate?: boolean } | null)?.openCreate)
  const [dialog, setDialog] = useState<DialogState>(openCreateOnArrival ? { kind: 'create' } : null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')

  // The header's Create event link opens the dialog once; clear that request from history.
  useEffect(() => {
    if (openCreateOnArrival) navigate(location.pathname, { replace: true, state: null })
  }, [openCreateOnArrival, navigate, location.pathname])

  const categories = useMemo(() => categoriesOf(events), [events])
  const shown = useMemo(() => {
    const text = query.trim().toLowerCase()
    return events.filter(
      (event) =>
        (!text || event.name.toLowerCase().includes(text) || event.code.toLowerCase().includes(text)) &&
        (!category || event.category.toLowerCase() === category.toLowerCase()),
    )
  }, [events, query, category])

  const closeDialog = () => setDialog(null)

  async function handleCreate(input: EventInput) {
    const created = await createEvent(token, input)
    changeEvents((current) => [...current, created].sort(bySoonest))
    closeDialog()
  }

  async function handleUpdate(id: string, input: EventInput) {
    const updated = await updateEvent(token, id, input)
    changeEvents((current) => current.map((event) => (event.id === updated.id ? updated : event)).sort(bySoonest))
    closeDialog()
  }

  async function handleDelete(event: EventItem) {
    setActionError(null)
    try {
      await deleteEvent(token, event.id)
      changeEvents((current) => current.filter((item) => item.id !== event.id))
    } catch (error) {
      setActionError(getErrorMessage(error))
    }
  }

  return (
    <main className="page-container flex flex-col gap-5 pt-8 pb-14">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl leading-tight font-bold tracking-[-0.015em] sm:text-[1.875rem]">Manage events</h1>
          <p className="text-ink-secondary">Create, edit and remove events, or add seats. Admins only.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setDialog({ kind: 'create' })}>
          <Icon name="plus" size={16} strokeWidth={2.25} />
          Create event
        </button>
      </div>

      <div className="flex flex-wrap gap-2.5">
        <div className="relative min-w-0 flex-[0_1_340px]">
          <Icon name="search" size={18} className="pointer-events-none absolute top-[11px] left-3 text-ink-muted" />
          <input
            type="search"
            aria-label="Filter by name or code"
            placeholder="Filter by name or code"
            value={query}
            onChange={(changeEvent) => setQuery(changeEvent.target.value)}
            className="input h-10 pl-[38px] text-sm"
          />
        </div>
        <Select
          ariaLabel="Category"
          value={category}
          options={[{ value: '', label: 'All categories' }, ...categories.map((item) => ({ value: item, label: item }))]}
          onChange={setCategory}
        />
      </div>

      <FormAlert message={actionError} />

      {state.status === 'loading' && (
        <section aria-label="Loading events" aria-busy="true" className="flex flex-col gap-2">
          {[0, 1, 2, 3].map((index) => (
            <div key={index} className="h-[60px] animate-pulse rounded-lg bg-skeleton motion-reduce:animate-none" />
          ))}
        </section>
      )}
      {state.status === 'error' && (
        <StatePanel
          tone="error"
          icon="alert"
          title="We couldn’t load events"
          message="Check your connection and try again."
          action={
            <button type="button" className="btn btn-primary" onClick={reload}>
              Try again
            </button>
          }
        />
      )}
      {state.status === 'ready' && events.length === 0 && (
        <StatePanel icon="calendar" title="No upcoming events" message="Create an event to open it for booking." />
      )}
      {state.status === 'ready' && events.length > 0 && shown.length === 0 && (
        <StatePanel icon="search" title="No events match" message="Try another name, code or category." />
      )}
      {state.status === 'ready' && shown.length > 0 && (
        <ManageEventsTable
          events={shown}
          onEdit={(event) => setDialog({ kind: 'edit', event })}
          onAddSeats={(event) => setDialog({ kind: 'add-seats', event })}
          onDelete={(event) => setDialog({ kind: 'delete', event })}
        />
      )}

      {dialog?.kind === 'create' && (
        <Modal title="Create event" onClose={closeDialog} size="lg">
          <EventForm submitLabel="Create event" pendingLabel="Creating…" onSubmit={handleCreate} onCancel={closeDialog} />
        </Modal>
      )}
      {dialog?.kind === 'edit' && (
        <Modal title="Edit event" onClose={closeDialog} size="lg">
          <EventForm
            initialValues={toEventFormValues(dialog.event)}
            submitLabel="Save changes"
            pendingLabel="Saving…"
            onSubmit={(input) => handleUpdate(dialog.event.id, input)}
            onCancel={closeDialog}
          />
        </Modal>
      )}
      {dialog?.kind === 'add-seats' && (
        <AddSeatsDialog
          event={dialog.event}
          token={token}
          onClose={closeDialog}
          onAdded={(updated) => {
            changeEvents((current) => current.map((item) => (item.id === updated.id ? updated : item)))
            closeDialog()
          }}
        />
      )}
      {dialog?.kind === 'delete' && (
        <ConfirmDialog
          title={`Delete “${dialog.event.name}”?`}
          description="The event is removed from the listing. This can’t be undone."
          cancelLabel="Keep event"
          confirmLabel="Delete event"
          pendingLabel="Deleting…"
          onConfirm={() => handleDelete(dialog.event)}
          onClose={closeDialog}
        />
      )}
    </main>
  )
}
