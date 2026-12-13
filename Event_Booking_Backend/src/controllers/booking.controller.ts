import type { Request, Response } from "express";
import { HttpError } from "../errors/HttpError.js";
import { bookTickets, cancelBooking, listBookingsForUser } from "../services/booking.service.js";
import { parseTickets } from "../validators/booking.validator.js";

/** The signed-in user's id. Requires requireAuth earlier in the chain. */
function currentUserId(req: Request): string {
  if (!req.auth) throw HttpError.unauthorized("Authentication required");
  return req.auth.userId;
}

/** POST /api/events/:id/book */
export async function book(req: Request<{ id: string }>, res: Response) {
  const result = await bookTickets(currentUserId(req), req.params.id, parseTickets(req.body));
  res.status(201).json(result);
}

/** GET /api/bookings/me */
export async function listMine(req: Request, res: Response) {
  const bookings = await listBookingsForUser(currentUserId(req));
  res.status(200).json({ bookings });
}

/** POST /api/bookings/:id/cancel */
export async function cancel(req: Request<{ id: string }>, res: Response) {
  const result = await cancelBooking(currentUserId(req), req.params.id);
  res.status(200).json(result);
}
