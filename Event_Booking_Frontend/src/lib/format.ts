/** Formatting shared across pages. Prices are in rupees, as in the reference. */

const rupees = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 })

/** "₹1,598". Event cards and tables show FREE instead of ₹0. */
export function formatMoney(amount: number): string {
  return `₹${rupees.format(amount)}`
}

const time = new Intl.DateTimeFormat('en-US', { hour: 'numeric', minute: '2-digit' })
const weekday = new Intl.DateTimeFormat('en-GB', { weekday: 'short' })
const dayMonth = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' })
const dayMonthYear = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })
const longDate = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

function isSameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
}

/** Card date line: "Sat, 15 Jun · 7:30 PM", or "Today · 7:30 PM". */
export function formatEventWhen(iso: string, now: Date = new Date()): string {
  const date = new Date(iso)
  const day = isSameDay(date, now) ? 'Today' : `${weekday.format(date)}, ${dayMonth.format(date)}`
  return `${day} · ${time.format(date)}`
}

/** Details page: "Saturday, 15 June 2030 · 7:30 PM". */
export function formatEventWhenLong(iso: string): string {
  const date = new Date(iso)
  return `${longDate.format(date)} · ${time.format(date)}`
}

/** Admin table: "15 Jun 2030, 7:30 PM". */
export function formatEventDateTime(iso: string): string {
  const date = new Date(iso)
  return `${dayMonthYear.format(date)}, ${time.format(date)}`
}

/** "13 Dec", for booked / cancelled on. */
export function formatShortDate(iso: string): string {
  return dayMonth.format(new Date(iso))
}

export function ticketsLabel(count: number): string {
  return `${count} ${count === 1 ? 'ticket' : 'tickets'}`
}

export function seatsLabel(count: number): string {
  return `${count} ${count === 1 ? 'seat' : 'seats'}`
}

/** "AP" for "Asha Patel"; first two initials. */
export function initials(name: string): string {
  const letters = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0]?.toUpperCase() ?? '')
  return (letters.length > 1 ? letters[0] + letters[letters.length - 1] : letters[0] ?? '?').slice(0, 2)
}
