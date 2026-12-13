import { Modal } from '../../../components/ui/Modal'
import { formatEventWhen } from '../../../lib/format'
import type { EventItem } from '../../events/types'
import type { BookingResult } from '../types'
import { BookingPanel } from './BookingPanel'

interface QuickBookDialogProps {
  event: EventItem
  token: string
  onBooked: (result: BookingResult, tickets: number) => void
  onClose: () => void
}

/** Quick-book dialog opened from an event card's Book button (reference: Booking panel). */
export function QuickBookDialog({ event, token, onBooked, onClose }: QuickBookDialogProps) {
  return (
    <Modal
      title={`Book tickets: ${event.name}`}
      description={`${formatEventWhen(event.startsAt)} · ${event.venue}`}
      onClose={onClose}
      size="sm"
    >
      <BookingPanel event={event} token={token} onBooked={onBooked} autoFocus />
    </Modal>
  )
}
