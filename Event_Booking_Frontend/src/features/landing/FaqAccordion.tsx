import { ChevronDown } from '@primeicons/react/chevron-down'
import { Accordion } from '@primereact/ui/accordion'

/** Answers match how the app behaves (booking rules live in the API and BookingPanel). */
const QUESTIONS = [
  {
    value: 'book',
    question: 'How do I book tickets?',
    answer: 'Open an event, choose how many tickets you want and press Book now. Your seats are held only once the booking is confirmed.',
  },
  {
    value: 'how-many',
    question: 'How many tickets can I book at once?',
    answer: 'Any whole number from 1 up to the seats still available for that event.',
  },
  {
    value: 'cancel',
    question: 'Can I cancel a booking?',
    answer: 'Yes. Open My bookings and cancel any confirmed booking until the event starts. The seats go back on sale straight away.',
  },
  {
    value: 'free',
    question: 'Are there free events?',
    answer: 'Yes. On Search events, set the price filter to Free to see them all.',
  },
  {
    value: 'account',
    question: 'Do I need an account?',
    answer: 'Yes. Sign in to browse events, book seats and manage your bookings.',
  },
] as const

/** Frequently asked questions in a PrimeReact Accordion; one answer open at a time. */
export function FaqAccordion() {
  return (
    <section aria-labelledby="faq-heading" className="flex flex-col gap-4">
      <h2 id="faq-heading" className="text-[1.375rem] font-bold tracking-[-0.01em]">
        Questions
      </h2>
      <Accordion.Root className="card overflow-hidden">
        {QUESTIONS.map(({ value, question, answer }) => (
          <Accordion.Panel key={value} value={value}>
            <Accordion.Header>
              <Accordion.Trigger className="flex w-full items-center justify-between gap-3 text-left">
                {question}
                <Accordion.Indicator>
                  <ChevronDown aria-hidden="true" className="transition-transform in-data-open:rotate-180" />
                </Accordion.Indicator>
              </Accordion.Trigger>
            </Accordion.Header>
            <Accordion.Content>
              <p className="text-sm text-ink-secondary">{answer}</p>
            </Accordion.Content>
          </Accordion.Panel>
        ))}
      </Accordion.Root>
    </section>
  )
}
