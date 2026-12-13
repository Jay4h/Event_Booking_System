import { toast } from '@primereact/ui/toaster'
import { useCallback } from 'react'
import { useNavigate } from 'react-router'
import { ticketsLabel } from '../../lib/format'
import { ROUTES } from '../../routes/paths'

/** Confirms a booking the API has accepted: "2 tickets booked for Rock Night" with a View booking action. */
export function useBookingToast() {
  const navigate = useNavigate()
  return useCallback(
    (eventName: string, tickets: number) => {
      const id = toast.success({
        title: 'Booked',
        description: `${ticketsLabel(tickets)} booked for ${eventName}`,
        action: {
          children: 'View booking',
          onClick: () => {
            toast.dismiss(id)
            navigate(ROUTES.bookings)
          },
        },
      })
    },
    [navigate],
  )
}
