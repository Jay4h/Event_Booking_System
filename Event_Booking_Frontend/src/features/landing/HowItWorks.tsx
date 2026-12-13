import { Search } from '@primeicons/react/search'
import { Ticket } from '@primeicons/react/ticket'
import { User } from '@primeicons/react/user'

const STEPS = [
  { title: 'Find an event', text: 'Search by name or venue, then narrow by category, dates and price.', Icon: Search },
  { title: 'Book your seats', text: 'Pick how many tickets you need. Seats are yours once the booking is confirmed.', Icon: Ticket },
  { title: 'Manage your tickets', text: 'See every booking in one place and cancel any time before the event starts.', Icon: User },
] as const

/** Three-step explainer. */
export function HowItWorks() {
  return (
    <section aria-labelledby="how-heading" className="flex flex-col gap-5">
      <h2 id="how-heading" className="text-[1.375rem] font-bold tracking-[-0.01em]">
        How it works
      </h2>
      <ol className="grid gap-4 sm:grid-cols-3">
        {STEPS.map(({ title, text, Icon }, index) => (
          <li key={title} className="card flex flex-col gap-2 p-5">
            <span className="flex items-center gap-2 text-sm font-semibold text-brand">
              <span aria-hidden="true" className="flex size-9 items-center justify-center rounded-lg bg-brand-subtle">
                <Icon className="size-4" />
              </span>
              Step {index + 1}
            </span>
            <h3 className="text-base font-bold">{title}</h3>
            <p className="text-sm text-ink-secondary">{text}</p>
          </li>
        ))}
      </ol>
    </section>
  )
}
