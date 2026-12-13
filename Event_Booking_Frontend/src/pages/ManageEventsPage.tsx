import { useState } from 'react'
import { FormAlert } from '../components/ui/FormAlert'
import { useAuth } from '../features/auth/useAuth'
import { AddSeatsForm } from '../features/events/components/AddSeatsForm'
import { EventForm } from '../features/events/components/EventForm'
import { EventList } from '../features/events/components/EventList'
import { toEventFormValues } from '../features/events/eventForm'
import { createEvent, deleteEvent, updateEvent } from '../features/events/eventsApi'
import type { EventInput, EventItem } from '../features/events/types'
import { useUpcomingEvents } from '../features/events/useUpcomingEvents'
import { getErrorMessage } from '../lib/apiClient'

function bySoonest(a: EventItem, b: EventItem) {
  return a.startsAt.localeCompare(b.startsAt)
}

const SECONDARY_BUTTON =
  'h-10 rounded-md border border-field-border bg-surface px-4 text-sm font-medium text-ink hover:bg-canvas focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus'
const DANGER_BUTTON =
  'h-10 rounded-md border border-danger bg-surface px-4 text-sm font-medium text-danger hover:bg-danger-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus'

/** Admin-only page (behind AdminGuard). The API still enforces admin access on every request. */
export function ManageEventsPage() {
  const { session } = useAuth()
  const token = session?.token ?? ''
  const { events, setEvents, state } = useUpcomingEvents(session?.token)
  const [editing, setEditing] = useState<EventItem | null>(null)
  const [formKey, setFormKey] = useState(0)
  const [actionError, setActionError] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  async function handleCreate(input: EventInput) {
    const created = await createEvent(token, input)
    setEvents((current) => [...current, created].sort(bySoonest))
    setFormKey((key) => key + 1) // fresh, empty form
  }

  async function handleUpdate(input: EventInput) {
    if (!editing) return
    const updated = await updateEvent(token, editing.id, input)
    setEvents((current) => current.map((event) => (event.id === updated.id ? updated : event)).sort(bySoonest))
    setEditing(null)
  }

  async function handleDelete(event: EventItem) {
    if (deletingId) return
    if (!window.confirm(`Delete "${event.name}"? This can't be undone.`)) return

    setActionError(null)
    setDeletingId(event.id)
    try {
      await deleteEvent(token, event.id)
      setEvents((current) => current.filter((item) => item.id !== event.id))
      if (editing?.id === event.id) setEditing(null)
    } catch (error) {
      setActionError(getErrorMessage(error))
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <main className="mx-auto max-w-4xl px-6 py-10">
      <h1 className="text-2xl font-semibold text-ink">Manage events</h1>

      <section aria-labelledby="event-form-heading" className="mt-8 rounded-lg border border-line bg-surface p-6">
        <h2 id="event-form-heading" className="text-lg font-semibold text-ink">
          {editing ? `Edit event: ${editing.name}` : 'Add an event'}
        </h2>
        <div className="mt-5">
          {editing ? (
            <EventForm
              key={editing.id}
              initialValues={toEventFormValues(editing)}
              submitLabel="Save changes"
              pendingLabel="Saving…"
              onSubmit={handleUpdate}
              onCancel={() => setEditing(null)}
            />
          ) : (
            <EventForm key={`new-${formKey}`} submitLabel="Add event" pendingLabel="Adding…" onSubmit={handleCreate} />
          )}
        </div>
      </section>

      <section aria-labelledby="manage-list-heading" className="mt-10">
        <h2 id="manage-list-heading" className="text-lg font-semibold text-ink">
          Upcoming events
        </h2>
        <div className="mt-4 space-y-4">
          <FormAlert message={actionError} />
          {state.status === 'loading' && <p className="text-ink-muted">Loading events…</p>}
          {state.status === 'error' && <FormAlert message={state.message} />}
          {state.status === 'ready' && (
            <EventList
              events={events}
              label="Events to manage"
              emptyMessage="No upcoming events. Add one above."
              renderActions={(event) => (
                <div className="flex flex-col gap-3">
                  <div className="flex gap-2">
                    <button type="button" aria-label={`Edit ${event.name}`} className={SECONDARY_BUTTON} onClick={() => setEditing(event)}>
                      Edit
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${event.name}`}
                      aria-busy={deletingId === event.id}
                      className={DANGER_BUTTON}
                      onClick={() => void handleDelete(event)}
                    >
                      {deletingId === event.id ? 'Deleting…' : 'Delete'}
                    </button>
                  </div>
                  <AddSeatsForm
                    event={event}
                    token={token}
                    onAdded={(updated) => setEvents((current) => current.map((item) => (item.id === updated.id ? updated : item)))}
                  />
                </div>
              )}
            />
          )}
        </div>
      </section>
    </main>
  )
}
