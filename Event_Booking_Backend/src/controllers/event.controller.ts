import type { Request, Response } from "express";
import {
  addSeats as addSeatsToEvent,
  createEvent,
  deleteEvent,
  getEventById,
  listUpcomingEvents,
  searchEventCatalogue,
  updateEvent,
} from "../services/event.service.js";
import { parseSeatsToAdd } from "../validators/booking.validator.js";
import { parseEventInput } from "../validators/event.validator.js";
import { parseEventSearch } from "../validators/eventSearch.validator.js";

export async function create(req: Request, res: Response) {
  const event = await createEvent(parseEventInput(req.body));
  res.status(201).json({ event });
}

export async function list(_req: Request, res: Response) {
  const events = await listUpcomingEvents();
  res.status(200).json({ events });
}

/** GET /api/events/search — filters, sort, optional pagination and the category list. */
export async function search(req: Request, res: Response) {
  const result = await searchEventCatalogue(parseEventSearch(req.query));
  res.status(200).json(result);
}

/** GET /api/events/:id — any event, past ones included. */
export async function show(req: Request<{ id: string }>, res: Response) {
  const event = await getEventById(req.params.id);
  res.status(200).json({ event });
}

export async function update(req: Request<{ id: string }>, res: Response) {
  const event = await updateEvent(req.params.id, parseEventInput(req.body));
  res.status(200).json({ event });
}

export async function remove(req: Request<{ id: string }>, res: Response) {
  await deleteEvent(req.params.id);
  res.status(204).end();
}

/** POST /api/events/:id/add-seats (admin only) */
export async function addSeats(req: Request<{ id: string }>, res: Response) {
  const event = await addSeatsToEvent(req.params.id, parseSeatsToAdd(req.body));
  res.status(200).json({ event });
}
