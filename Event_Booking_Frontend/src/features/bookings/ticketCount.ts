/**
 * Checks a typed ticket count against the business rule: a whole number of at least 1
 * that does not exceed the seats available. Returns an error message, or undefined if valid.
 * The server applies the same rule, so this only saves a round trip.
 */
export function ticketCountError(text: string, seatsAvailable: number): string | undefined {
  if (text.trim() === '') return 'Enter how many tickets you want'

  const count = Number(text)
  if (!Number.isInteger(count) || count < 1) return 'Choose a whole number of tickets, at least 1'
  if (count > seatsAvailable) return `Only ${seatsAvailable} seats left. Choose ${seatsAvailable} or fewer`
  return undefined
}

export function ticketsLabel(count: number): string {
  return `${count} ${count === 1 ? 'ticket' : 'tickets'}`
}
