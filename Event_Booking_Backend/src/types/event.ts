/** Event fields an admin provides when creating or updating an event. */
export interface EventInput {
  code: string;
  name: string;
  venue: string;
  category: string;
  startsAt: Date;
  price: number;
  seatsAvailable: number;
}

/** Event as returned by the API. Dates are ISO strings. */
export interface PublicEvent {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  price: number;
  seatsAvailable: number;
}
